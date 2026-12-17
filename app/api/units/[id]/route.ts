
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Unit from "@/models/Unit";
import Room from "@/models/Room";
import Booking from "@/models/Booking";
import { isAdminOrStaff } from "@/lib/roles";

function isValidId(id: string) {
  return mongoose.Types.ObjectId.isValid(id);
}

const editableFields = [
  "Space_id",
  "Space_name",
  "description",
  "Minimum_Stay_Days",
  "bedrooms",
  "pricePerMonth",
  "currency",
  "images",
  "amenities",
  "status",
] as const;

// GET /api/units/[id]
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid Unit ID" },
        { status: 400 }
      );
    }

    const unit = await Unit.findById(id);

    if (!unit) {
      return NextResponse.json(
        { success: false, message: "Unit not found" },
        { status: 404 }
      );
    }

    // Include Rooms for short-term Units.
    if (unit.rentalType === "short_term") {
      const rooms = await Room.find({ unit: unit._id }).sort({
        createdAt: -1,
      });

      return NextResponse.json(
        {
          success: true,
          data: {
            ...unit.toObject(),
            rooms,
          },
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { success: true, data: unit },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/units/[id] error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch Unit" },
      { status: 500 }
    );
  }
}

// PATCH /api/units/[id]
// Admin/staff only.
// rentalType and owner cannot be changed through this endpoint.
// Uses save() to run document validation.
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
        { success: false, message: "You don't have permission to update Units" },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid Unit ID" },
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

    const unsupportedFields = Object.keys(body).filter(
      (key) =>
        !editableFields.includes(key as (typeof editableFields)[number])
    );

    if (unsupportedFields.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Unsupported or protected fields: ${unsupportedFields.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const unit = await Unit.findById(id);

    if (!unit) {
      return NextResponse.json(
        { success: false, message: "Unit not found" },
        { status: 404 }
      );
    }

    if (
      body.status !== undefined &&
      !["active", "inactive", "archived"].includes(body.status)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid Unit status" },
        { status: 400 }
      );
    }

    if (
      body.Minimum_Stay_Days !== undefined &&
      (!Number.isInteger(Number(body.Minimum_Stay_Days)) ||
        Number(body.Minimum_Stay_Days) < 1)
    ) {
      return NextResponse.json(
        { success: false, message: "Minimum_Stay_Days must be a positive integer" },
        { status: 400 }
      );
    }

    if (
      body.bedrooms !== undefined &&
      (!Number.isInteger(Number(body.bedrooms)) ||
        Number(body.bedrooms) < 0)
    ) {
      return NextResponse.json(
        { success: false, message: "bedrooms must be a non-negative integer" },
        { status: 400 }
      );
    }

    if (unit.rentalType === "short_term") {
      if (
        body.pricePerMonth !== undefined &&
        body.pricePerMonth !== null &&
        body.pricePerMonth !== ""
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Short-term Units do not have a Unit-level price. Update the monthly price on each Room instead.",
          },
          { status: 400 }
        );
      }
    } else if (body.pricePerMonth !== undefined) {
      const price = Number(body.pricePerMonth);

      if (!Number.isFinite(price) || price <= 0) {
        return NextResponse.json(
          { success: false, message: "pricePerMonth must be greater than zero" },
          { status: 400 }
        );
      }

      body.pricePerMonth = price;
    }

    unit.set(body);
    await unit.save();

    // Archiving a parent Unit also deactivates all its Rooms.
    // Reactivating the parent does not automatically reactivate its Rooms.
    if (unit.status === "archived") {
      await Room.updateMany(
        { unit: unit._id },
        { $set: { status: "inactive" } }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Unit updated successfully",
        data: unit,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("PATCH /api/units/[id] error:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 }
      );
    }

    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json(
        { success: false, message: "A Unit with this Space ID already exists" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update Unit" },
      { status: 500 }
    );
  }
}

// DELETE /api/units/[id]
// Admin only.
//
// Default: archive the Unit and deactivate its Rooms.
// ?permanent=true: permanently delete the Unit and its Rooms only
// when neither the Unit nor any of its Rooms has booking history.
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
        { success: false, message: "Only admins can delete Units" },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid Unit ID" },
        { status: 400 }
      );
    }

    const unit = await Unit.findById(id);

    if (!unit) {
      return NextResponse.json(
        { success: false, message: "Unit not found" },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(req.url);
    const permanent = searchParams.get("permanent") === "true";

    // Default deletion: archive the Unit and deactivate its Rooms.
    if (!permanent) {
      unit.status = "archived";
      await unit.save();

      await Room.updateMany(
        { unit: unit._id },
        { $set: { status: "inactive" } }
      );

      return NextResponse.json(
        {
          success: true,
          message: "Unit archived and its Rooms deactivated successfully",
          data: unit,
        },
        { status: 200 }
      );
    }

    const rooms = await Room.find({ unit: unit._id }).select("_id");
    const roomIds = rooms.map((room) => room._id);

    // Preserve every booking reference, including cancelled and completed
    // bookings, so historical records are not orphaned.
    const bookingHistory = await Booking.exists({
      $or: [
        { unit: unit._id },
        ...(roomIds.length > 0 ? [{ room: { $in: roomIds } }] : []),
      ],
    });

    if (bookingHistory) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This Unit or one of its Rooms has booking history. It cannot be permanently deleted. Archive the Unit instead.",
        },
        { status: 409 }
      );
    }

    // No booking history exists, so the child Rooms can be removed first.
    await Room.deleteMany({ unit: unit._id });
    await Unit.findByIdAndDelete(unit._id);

    return NextResponse.json(
      {
        success: true,
        message: "Unit and its Rooms permanently deleted",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/units/[id] error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete Unit" },
      { status: 500 }
    );
  }
}
