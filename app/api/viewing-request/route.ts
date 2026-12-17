
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import ViewingRequest from "@/models/ViewingRequest";
import Unit from "@/models/Unit";
import User from "@/models/User";
import StaffProfile from "@/models/StaffProfile";
import { createNotification } from "@/lib/createNotification";

// Staff positions that should receive viewing request notifications.
const VIEWING_STAFF_POSITIONS = [
  "property_manager",
  "receptionist",
];

const MODE_BY_RENTAL_TYPE: Record<
  "long_term" | "mid_term",
  "in_person" | "virtual"
> = {
  long_term: "in_person",
  mid_term: "virtual",
};

const MODE_LABEL: Record<"in_person" | "virtual", string> = {
  in_person: "in-person",
  virtual: "virtual",
};

const VALID_VIEWING_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;

function isValidId(id: string) {
  return mongoose.Types.ObjectId.isValid(id);
}

function getUnitName(unit: {
  Space_name?: string;
  Space_id?: string;
}) {
  return unit.Space_name || unit.Space_id || "the listing";
}

// Shared notification payload.
type NotificationPayload = {
  type:
    | "viewing_pending"
    | "viewing_approved"
    | "viewing_rejected"
    | "general";
  title: string;
  message: string;
  link: string;
  refId?: unknown;
  refModel?: "Booking" | "ViewingRequest" | null;
};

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
          refId: payload.refId as string | undefined,
          refModel: payload.refModel,
        })
      )
    );
  } catch (error) {
    console.error("notifyAdmins error:", error);
  }
}

// Notify staff based on their StaffProfile positions.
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
          refId: payload.refId as string | undefined,
          refModel: payload.refModel,
        })
      )
    );
  } catch (error) {
    console.error("notifyStaff error:", error);
  }
}

// -----------------------------------------------
// POST /api/viewing-request
// Submit a viewing request.
// Only long_term and mid_term Units support viewing requests.
// -----------------------------------------------
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    const { userId, unitId, preferredDate, message } = body;

    if (!userId || !unitId || !preferredDate) {
      return NextResponse.json(
        {
          success: false,
          message: "userId, unitId and preferredDate are required",
        },
        { status: 400 }
      );
    }

    if (
      typeof userId !== "string" ||
      typeof unitId !== "string" ||
      !isValidId(userId) ||
      !isValidId(unitId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID or Unit ID" },
        { status: 400 }
      );
    }

    if (
      message !== undefined &&
      typeof message !== "string"
    ) {
      return NextResponse.json(
        { success: false, message: "Message must be a string" },
        { status: 400 }
      );
    }

    const preferred = new Date(preferredDate);

    if (Number.isNaN(preferred.getTime())) {
      return NextResponse.json(
        { success: false, message: "Invalid preferred date" },
        { status: 400 }
      );
    }

    if (preferred < new Date()) {
      return NextResponse.json(
        {
          success: false,
          message: "Preferred date cannot be in the past",
        },
        { status: 400 }
      );
    }

    const user = await User.findById(userId).select("_id name email phone");

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    const unit = await Unit.findById(unitId).select(
      "Space_name Space_id rentalType status"
    );

    if (!unit) {
      return NextResponse.json(
        { success: false, message: "Unit not found" },
        { status: 404 }
      );
    }

    if (unit.status !== "active") {
      return NextResponse.json(
        {
          success: false,
          message: "This Unit is not currently available for viewing",
        },
        { status: 400 }
      );
    }

    if (
      unit.rentalType !== "long_term" &&
      unit.rentalType !== "mid_term"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Viewing requests aren't available for short_term units. Book a room directly instead.",
        },
        { status: 400 }
      );
    }

    const mode = MODE_BY_RENTAL_TYPE[unit.rentalType];
    const unitName = getUnitName(unit);

    const existingRequest = await ViewingRequest.findOne({
      user: userId,
      unit: unitId,
      status: "pending",
    });

    if (existingRequest) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You already have a pending viewing request for this Unit",
        },
        { status: 409 }
      );
    }

    const viewingRequest = await ViewingRequest.create({
      user: userId,
      unit: unitId,
      rentalType: unit.rentalType,
      mode,
      preferredDate: preferred,
      message: message?.trim() || "",
      status: "pending",
    });

    const populated = await viewingRequest.populate([
      {
        path: "unit",
        select:
          "Space_name Space_id description bedrooms images rentalType",
      },
      {
        path: "user",
        select: "name email phone",
      },
    ]);

    const preferredFmt = preferred.toLocaleDateString("en-US", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    const guestName = user.name || "A guest";
    const modeLabel = MODE_LABEL[mode];

    // Notify the guest.
    await createNotification({
      userId: user._id,
      type: "viewing_pending",
      title: "Viewing Request Submitted",
      message: `Your ${modeLabel} viewing request for ${unitName} on ${preferredFmt} has been submitted and is awaiting review. We'll notify you once it's confirmed.`,
      link: "/viewing-requests",
      refId: viewingRequest._id,
      refModel: "ViewingRequest",
    });

    const staffNotifPayload = {
      type: "viewing_pending" as const,
      title: "New Viewing Request",
      message: `${guestName} has requested a ${modeLabel} viewing of ${unitName} on ${preferredFmt}. Review and approve or decline.`,
      refId: viewingRequest._id,
      refModel: "ViewingRequest" as const,
    };

    // Notify admins.
    await notifyAdmins({
      ...staffNotifPayload,
      link: "/admin/viewing-requests",
    });

    // Notify relevant staff.
    await notifyStaff({
      ...staffNotifPayload,
      link: "/staff/viewings",
    });

    return NextResponse.json(
      {
        success: true,
        message: "Viewing request submitted successfully",
        data: populated,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/viewing-request error:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to submit viewing request",
      },
      { status: 500 }
    );
  }
}

// -----------------------------------------------
// GET /api/viewing-request
// Fetch viewing requests.
// -----------------------------------------------
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);

    const userId = searchParams.get("userId");
    const unitId = searchParams.get("unitId");
    const status = searchParams.get("status");

    const filter: Record<string, unknown> = {};

    if (userId) {
      if (!isValidId(userId)) {
        return NextResponse.json(
          { success: false, message: "Invalid user ID" },
          { status: 400 }
        );
      }

      filter.user = userId;
    }

    if (unitId) {
      if (!isValidId(unitId)) {
        return NextResponse.json(
          { success: false, message: "Invalid Unit ID" },
          { status: 400 }
        );
      }

      filter.unit = unitId;
    }

    if (status) {
      if (
        !VALID_VIEWING_STATUSES.includes(
          status as (typeof VALID_VIEWING_STATUSES)[number]
        )
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid viewing request status" },
          { status: 400 }
        );
      }

      filter.status = status;
    }

    const requests = await ViewingRequest.find(filter)
      .populate({
        path: "unit",
        select:
          "Space_name Space_id description bedrooms images amenities rentalType status",
      })
      .populate({
        path: "user",
        select: "name email phone",
      })
      .sort({ createdAt: -1 });

    return NextResponse.json(
      {
        success: true,
        count: requests.length,
        data: requests,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/viewing-request error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch viewing requests",
      },
      { status: 500 }
    );
  }
}
