
// app/api/units/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Unit from "@/models/Unit";
import Booking from "@/models/Booking";
import { isAdminOrStaff } from "@/lib/roles";

// Fields that can be updated
const UPDATABLE_FIELDS = [
  "Space_id",
  "Space_name",
  "Minimum_Stay_Days",
  "description",
  "bedrooms",
  "pricePerMonth",
  "currency",
  "furnished",
  "images",
  "amenities",
  "status",
] as const;

// --------------------------------------------------
// GET /api/units/[id]
// Fetch a single unit
// --------------------------------------------------

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } | Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid unit ID",
        },
        { status: 400 }
      );
    }

    const unit = await Unit.findById(id);

    if (!unit) {
      return NextResponse.json(
        {
          success: false,
          message: "Unit not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: unit,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/units/[id] error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch unit",
      },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// PATCH /api/units/[id]
// Update an existing unit
// Admin and staff only
// --------------------------------------------------

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } | Promise<{ id: string }> }
) {
  try {
    // Authentication
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    // Authorization
    const role = token.role as string;

    if (!isAdminOrStaff(role)) {
      return NextResponse.json(
        {
          success: false,
          message: "You don't have permission to update units",
        },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid unit ID",
        },
        { status: 400 }
      );
    }

    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request body",
        },
        { status: 400 }
      );
    }

    // rentalType is immutable
    if (Object.prototype.hasOwnProperty.call(body, "rentalType")) {
      return NextResponse.json(
        {
          success: false,
          message: "Rental type cannot be changed after unit creation",
        },
        { status: 400 }
      );
    }

    // Owner cannot be changed through this endpoint
    if (Object.prototype.hasOwnProperty.call(body, "owner")) {
      return NextResponse.json(
        {
          success: false,
          message: "Unit owner cannot be changed",
        },
        { status: 400 }
      );
    }

    // Find existing unit
    const unit = await Unit.findById(id);

    if (!unit) {
      return NextResponse.json(
        {
          success: false,
          message: "Unit not found",
        },
        { status: 404 }
      );
    }

    // Update only permitted fields
    for (const field of UPDATABLE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        unit.set(field, body[field]);
      }
    }

    // Save with Mongoose schema validation
    const updated = await unit.save();

    return NextResponse.json(
      {
        success: true,
        message: "Unit updated successfully",
        data: updated,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("PATCH /api/units/[id] error:", error);

    // Mongoose validation errors
    if (
      error instanceof mongoose.Error.ValidationError ||
      error instanceof mongoose.Error.CastError
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unit validation failed",
          errors:
            error instanceof mongoose.Error.ValidationError
              ? Object.values(error.errors).map((err) => err.message)
              : [error.message],
        },
        { status: 400 }
      );
    }

    // Duplicate Space_id
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A unit with this Space_id already exists",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update unit",
      },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// DELETE /api/units/[id]
// Soft delete or permanently delete a unit
// Admin only
// --------------------------------------------------

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } | Promise<{ id: string }> }
) {
  try {
    // Authentication
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    // Admin authorization
    if (token.role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          message: "Only admins can delete units",
        },
        { status: 403 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid unit ID",
        },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(req.url);
    const permanent = searchParams.get("permanent") === "true";

    // -----------------------------------------------
    // Soft delete: archive unit
    // -----------------------------------------------

    if (!permanent) {
      const archived = await Unit.findByIdAndUpdate(
        id,
        { $set: { status: "archived" } },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

      if (!archived) {
        return NextResponse.json(
          {
            success: false,
            message: "Unit not found",
          },
          { status: 404 }
        );
      }

      return NextResponse.json(
        {
          success: true,
          message: "Unit archived successfully",
          data: archived,
        },
        { status: 200 }
      );
    }

    // -----------------------------------------------
    // Permanent delete
    // Check for active bookings first
    // -----------------------------------------------

    const activeBooking = await Booking.findOne({
      unit: id,
      status: {
        $in: ["pending", "confirmed"],
      },
    }).select("_id");

    if (activeBooking) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Cannot permanently delete a unit with pending or confirmed bookings",
        },
        { status: 409 }
      );
    }

    const deleted = await Unit.findByIdAndDelete(id);

    if (!deleted) {
      return NextResponse.json(
        {
          success: false,
          message: "Unit not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Unit permanently deleted",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/units/[id] error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete unit",
      },
      { status: 500 }
    );
  }
}
