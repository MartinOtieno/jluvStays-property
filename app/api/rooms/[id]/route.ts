
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Room from "@/models/Room";
import Unit from "@/models/Unit";
import Booking from "@/models/Booking";
import { isAdminOrStaff } from "@/lib/roles";

function isValidId(id: string) {
  return mongoose.Types.ObjectId.isValid(id);
}

const editableFields = [
  "label",
  "description",
  "pricePerMonth",
  "currency",
  "furnished",
  "images",
  "amenities",
  "status",
] as const;

// GET /api/rooms/[id]
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid room ID" },
        { status: 400 }
      );
    }

    const room = await Room.findById(id).populate(
      "unit",
      "Space_name Space_id description bedrooms amenities rentalType status"
    );

    if (!room) {
      return NextResponse.json(
        { success: false, message: "Room not found" },
        { status: 404 }
      );
    }

    // Do not expose Rooms under inactive or archived parent Units.
    const parentUnit = room.unit as unknown as {
      status?: string;
      rentalType?: string;
    } | null;

    if (
      !parentUnit ||
      parentUnit.status !== "active" ||
      parentUnit.rentalType !== "short_term"
    ) {
      return NextResponse.json(
        { success: false, message: "This room is not currently available" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, data: room },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/rooms/[id] error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch room" },
      { status: 500 }
    );
  }
}

// PATCH /api/rooms/[id]
// Admin/staff only.
// Uses document.save() so document validation middleware runs.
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
        { success: false, message: "You don't have permission to update rooms" },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid room ID" },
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

    const room = await Room.findById(id);

    if (!room) {
      return NextResponse.json(
        { success: false, message: "Room not found" },
        { status: 404 }
      );
    }

    if (
      body.pricePerMonth !== undefined &&
      (!Number.isFinite(Number(body.pricePerMonth)) ||
        Number(body.pricePerMonth) <= 0)
    ) {
      return NextResponse.json(
        { success: false, message: "pricePerMonth must be greater than zero" },
        { status: 400 }
      );
    }

    if (
      body.status !== undefined &&
      !["active", "inactive"].includes(body.status)
    ) {
      return NextResponse.json(
        { success: false, message: "Room status must be active or inactive" },
        { status: 400 }
      );
    }

    // A Room cannot be reactivated while its parent Unit is inactive.
    if (body.status === "active") {
      const parentUnit = await Unit.findById(room.unit).select("status rentalType");

      if (
        !parentUnit ||
        parentUnit.status !== "active" ||
        parentUnit.rentalType !== "short_term"
      ) {
        return NextResponse.json(
          { success: false, message: "Cannot activate a room under an inactive or non-short-term Unit" },
          { status: 400 }
        );
      }
    }

    room.set(body);
    await room.save();

    return NextResponse.json(
      {
        success: true,
        message: "Room updated successfully",
        data: room,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("PATCH /api/rooms/[id] error:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 400 }
      );
    }

    if ((error as { code?: number })?.code === 11000) {
      return NextResponse.json(
        { success: false, message: "A room with this label already exists in this Unit" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update room" },
      { status: 500 }
    );
  }
}

// DELETE /api/rooms/[id]
// Admin only.
// Default: deactivate the Room.
// ?permanent=true: permanently delete only if no Booking references it.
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
        { success: false, message: "Only admins can delete rooms" },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid room ID" },
        { status: 400 }
      );
    }

    const room = await Room.findById(id);

    if (!room) {
      return NextResponse.json(
        { success: false, message: "Room not found" },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(req.url);
    const permanent = searchParams.get("permanent") === "true";

    // Safe default: keep the Room and its booking references.
    if (!permanent) {
      room.status = "inactive";
      await room.save();

      return NextResponse.json(
        {
          success: true,
          message: "Room deactivated successfully",
          data: room,
        },
        { status: 200 }
      );
    }

    // Preserve all booking history, including cancelled/completed bookings.
    const bookingHistory = await Booking.exists({
      room: room._id,
    });

    if (bookingHistory) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This room has booking history and cannot be permanently deleted. Deactivate it instead.",
        },
        { status: 409 }
      );
    }

    await Room.findByIdAndDelete(room._id);

    return NextResponse.json(
      {
        success: true,
        message: "Room permanently deleted",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/rooms/[id] error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete room" },
      { status: 500 }
    );
  }
}
