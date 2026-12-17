
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { connectDB } from "@/lib/db";
import ViewingRequest from "@/models/ViewingRequest";
import User from "@/models/User";
import StaffProfile from "@/models/StaffProfile";
import mongoose from "mongoose";
import { createNotification } from "@/lib/createNotification";
import { isAdminOrStaff } from "@/lib/roles";

const VIEWING_STAFF_POSITIONS = [
  "property_manager",
  "receptionist",
];

const MODE_LABEL: Record<string, string> = {
  in_person: "in-person",
  virtual: "virtual",
};

const VALID_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;

type ViewingStatus = (typeof VALID_STATUSES)[number];

type NotificationPayload = {
  type:
    | "viewing_approved"
    | "viewing_rejected"
    | "viewing_pending"
    | "general";
  title: string;
  message: string;
  link: string;
  refId?: mongoose.Types.ObjectId;
};

function isValidId(id: string) {
  return mongoose.Types.ObjectId.isValid(id);
}

function getUnitName(unit: {
  Space_name?: string;
  Space_id?: string;
} | null) {
  return unit?.Space_name || unit?.Space_id || "the unit";
}

// Notify all admins.
async function notifyAdmins(payload: NotificationPayload) {
  try {
    const admins = await User.find({
      role: "admin",
    }).select("_id");

    await Promise.all(
      admins.map((admin) =>
        createNotification({
          userId: admin._id,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          link: payload.link,
          refId: payload.refId,
          refModel: "ViewingRequest",
        })
      )
    );
  } catch (error) {
    console.error("notifyAdmins error:", error);
  }
}

// Notify relevant staff using StaffProfile.
async function notifyStaff(payload: NotificationPayload) {
  try {
    const staffProfiles = await StaffProfile.find({
      position: { $in: VIEWING_STAFF_POSITIONS },
      isActive: true,
    }).select("user");

    const staffUserIds = staffProfiles
      .map((profile) => profile.user)
      .filter(Boolean);

    const staffUsers = await User.find({
      _id: { $in: staffUserIds },
      role: "staff",
    }).select("_id");

    await Promise.all(
      staffUsers.map((staff) =>
        createNotification({
          userId: staff._id,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          link: payload.link,
          refId: payload.refId,
          refModel: "ViewingRequest",
        })
      )
    );
  } catch (error) {
    console.error("notifyStaff error:", error);
  }
}

// PATCH /api/viewing-request/[id]
// Admin/staff only.
// Approve or reject a viewing request.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!isAdminOrStaff(token.role as string)) {
      return NextResponse.json(
        {
          success: false,
          message: "You don't have permission to update viewing requests",
        },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid viewing request ID",
        },
        { status: 400 }
      );
    }

    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    const status = body.status as ViewingStatus;

    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid viewing request status" },
        { status: 400 }
      );
    }

    const viewingRequest = await ViewingRequest.findById(id);

    if (!viewingRequest) {
      return NextResponse.json(
        { success: false, message: "Viewing request not found" },
        { status: 404 }
      );
    }

    if (viewingRequest.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          message: `This viewing request has already been ${viewingRequest.status}`,
        },
        { status: 409 }
      );
    }

    viewingRequest.status = status;
    await viewingRequest.save();

    const updated = await ViewingRequest.findById(id)
      .populate({
        path: "unit",
        select:
          "Space_name Space_id description bedrooms images amenities rentalType status",
      })
      .populate({
        path: "user",
        select: "name email phone",
      });

    if (!updated) {
      return NextResponse.json(
        { success: false, message: "Viewing request not found" },
        { status: 404 }
      );
    }

    const populatedUnit = updated.unit as unknown as {
      Space_name?: string;
      Space_id?: string;
    } | null;

    const populatedUser = updated.user as unknown as {
      _id: mongoose.Types.ObjectId;
      name?: string;
      email?: string;
    } | null;

    if (!populatedUser) {
      return NextResponse.json(
        {
          success: false,
          message: "The user associated with this viewing request was not found",
        },
        { status: 404 }
      );
    }

    const unitName = getUnitName(populatedUnit);
    const guestName = populatedUser.name || "A guest";
    const modeLabel = MODE_LABEL[updated.mode] ?? updated.mode;

    const preferredDate = new Date(
      updated.preferredDate
    ).toLocaleDateString("en-US", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    if (status === "approved") {
      await createNotification({
        userId: populatedUser._id,
        type: "viewing_approved",
        title: "Viewing Request Approved",
        message: `Your ${modeLabel} viewing request for ${unitName} on ${preferredDate} has been approved. Our team will contact you to confirm the time.`,
        link: "/viewing-requests",
        refId: updated._id,
        refModel: "ViewingRequest",
      });

      const staffPayload = {
        type: "viewing_approved" as const,
        title: "Viewing Approved",
        message: `${guestName}'s ${modeLabel} viewing request for ${unitName} on ${preferredDate} has been approved.`,
        refId: updated._id,
      };

      await notifyAdmins({
        ...staffPayload,
        link: "/admin/viewing-requests",
      });

      await notifyStaff({
        ...staffPayload,
        link: "/staff/viewings",
      });
    } else if (status === "rejected") {
      await createNotification({
        userId: populatedUser._id,
        type: "viewing_rejected",
        title: "Viewing Request Declined",
        message: `Unfortunately your ${modeLabel} viewing request for ${unitName} on ${preferredDate} could not be accommodated. Browse other available units or request a different date.`,
        link: "/listings",
        refId: updated._id,
        refModel: "ViewingRequest",
      });

      const staffPayload = {
        type: "viewing_rejected" as const,
        title: "Viewing Declined",
        message: `${guestName}'s ${modeLabel} viewing request for ${unitName} on ${preferredDate} has been declined.`,
        refId: updated._id,
      };

      await notifyAdmins({
        ...staffPayload,
        link: "/admin/viewing-requests",
      });

      await notifyStaff({
        ...staffPayload,
        link: "/staff/viewings",
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: `Viewing request ${status}`,
        data: updated,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("PATCH /api/viewing-request/[id] error:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update viewing request",
      },
      { status: 500 }
    );
  }
}

// GET /api/viewing-request/[id]
// Fetch a single viewing request.
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid viewing request ID" },
        { status: 400 }
      );
    }

    const request = await ViewingRequest.findById(id)
      .populate({
        path: "unit",
        select:
          "Space_name Space_id description bedrooms images amenities rentalType status",
      })
      .populate({
        path: "user",
        select: "name email phone",
      });

    if (!request) {
      return NextResponse.json(
        { success: false, message: "Viewing request not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: request,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/viewing-request/[id] error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch viewing request",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/viewing-request/[id]
// Admin only.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (token.role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          message: "Only admins can delete viewing requests",
        },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid viewing request ID" },
        { status: 400 }
      );
    }

    const deleted = await ViewingRequest.findByIdAndDelete(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, message: "Viewing request not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Viewing request deleted successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/viewing-request/[id] error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete viewing request",
      },
      { status: 500 }
    );
  }
}
