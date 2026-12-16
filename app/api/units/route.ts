
// app/api/units/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { connectDB } from "@/lib/db";
import Unit from "@/models/Unit";
import Booking from "@/models/Booking";
import { isAdminOrStaff } from "@/lib/roles";

const ALLOWED_RENTAL_TYPES = [
  "long_term",
  "mid_term",
  "short_term",
] as const;

const ALLOWED_STATUSES = [
  "active",
  "inactive",
  "archived",
] as const;

// --------------------------------------------------
// GET /api/units
// Fetch units with optional filters
// --------------------------------------------------

export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);

    const rentalType = searchParams.get("rentalType");
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const moveIn = searchParams.get("moveIn");
    const moveOut = searchParams.get("moveOut");
    const status = searchParams.get("status") ?? "active";

    const filter: Record<string, unknown> = {};

    // Status filtering
    if (status !== "all") {
      if (!ALLOWED_STATUSES.includes(status as typeof ALLOWED_STATUSES[number])) {
        return NextResponse.json(
          { success: false, message: "Invalid status" },
          { status: 400 }
        );
      }

      filter.status = status;
    }

    // Rental type filtering
    if (rentalType) {
      const requestedTypes = rentalType
        .split(",")
        .map((type) => type.trim())
        .filter(Boolean);

      const invalidType = requestedTypes.some(
        (type) =>
          !ALLOWED_RENTAL_TYPES.includes(
            type as typeof ALLOWED_RENTAL_TYPES[number]
          )
      );

      if (requestedTypes.length === 0 || invalidType) {
        return NextResponse.json(
          { success: false, message: "Invalid rentalType" },
          { status: 400 }
        );
      }

      filter.rentalType =
        requestedTypes.length === 1
          ? requestedTypes[0]
          : { $in: requestedTypes };
    }

    // Monthly price filtering
    if (minPrice !== null || maxPrice !== null) {
      const priceFilter: Record<string, number> = {};

      if (minPrice !== null) {
        const min = Number(minPrice);

        if (!Number.isFinite(min) || min < 0) {
          return NextResponse.json(
            { success: false, message: "Invalid minPrice" },
            { status: 400 }
          );
        }

        priceFilter.$gte = min;
      }

      if (maxPrice !== null) {
        const max = Number(maxPrice);

        if (!Number.isFinite(max) || max < 0) {
          return NextResponse.json(
            { success: false, message: "Invalid maxPrice" },
            { status: 400 }
          );
        }

        priceFilter.$lte = max;
      }

      if (
        priceFilter.$gte !== undefined &&
        priceFilter.$lte !== undefined &&
        priceFilter.$gte > priceFilter.$lte
      ) {
        return NextResponse.json(
          { success: false, message: "minPrice cannot exceed maxPrice" },
          { status: 400 }
        );
      }

      filter.pricePerMonth = priceFilter;
    }

    // Fetch units
    let units = await Unit.find(filter).sort({
      createdAt: -1,
    });

    // Availability filtering
    if (moveIn && moveOut) {
      const moveInDate = new Date(moveIn);
      const moveOutDate = new Date(moveOut);

      if (
        Number.isNaN(moveInDate.getTime()) ||
        Number.isNaN(moveOutDate.getTime()) ||
        moveInDate >= moveOutDate
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid moveIn/moveOut date range",
          },
          { status: 400 }
        );
      }

      const unitIds = units.map((unit) => unit._id);

      const overlapping = await Booking.find({
        unit: { $in: unitIds },
        status: { $in: ["pending", "confirmed"] },
        moveInDate: { $lt: moveOutDate },
        moveOutDate: { $gt: moveInDate },
      }).distinct("unit");

      const bookedIds = new Set(
        overlapping.map((id) => id.toString())
      );

      units = units.filter(
        (unit) => !bookedIds.has(unit._id.toString())
      );
    }

    return NextResponse.json(
      {
        success: true,
        count: units.length,
        data: units,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/units error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch units",
      },
      { status: 500 }
    );
  }
}

// --------------------------------------------------
// POST /api/units
// Create a new unit
// Admin and staff only
// --------------------------------------------------

export async function POST(req: NextRequest) {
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
          message: "You don't have permission to create units",
        },
        { status: 403 }
      );
    }

    await connectDB();

    const body = await req.json();

    const {
      Space_id,
      Space_name,
      Minimum_Stay_Days,
      description,
      rentalType,
      bedrooms,
      pricePerMonth,
      currency,
      furnished,
      images,
      amenities,
    } = body;

    // Determine owner from authenticated session
    const owner =
      (token.id as string | undefined) ??
      (token.sub as string | undefined);

    if (!owner) {
      return NextResponse.json(
        {
          success: false,
          message: "Could not determine owner from session",
        },
        { status: 400 }
      );
    }

    // Required fields
    if (!Space_name?.trim() || !description?.trim() || !rentalType) {
      return NextResponse.json(
        {
          success: false,
          message: "Space_name, description and rentalType are required",
        },
        { status: 400 }
      );
    }

    // Rental type validation
    if (
      !ALLOWED_RENTAL_TYPES.includes(
        rentalType as typeof ALLOWED_RENTAL_TYPES[number]
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid rentalType",
        },
        { status: 400 }
      );
    }

    // Price validation for long-term and mid-term
    if (rentalType === "long_term" || rentalType === "mid_term") {
      if (
        pricePerMonth === undefined ||
        pricePerMonth === null ||
        pricePerMonth === ""
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "pricePerMonth is required for long_term/mid_term units",
          },
          { status: 400 }
        );
      }

      if (
        typeof pricePerMonth !== "number" ||
        !Number.isFinite(pricePerMonth) ||
        pricePerMonth < 0
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "pricePerMonth must be a valid non-negative number",
          },
          { status: 400 }
        );
      }
    }

    // Furnished validation
    if (rentalType !== "short_term" && typeof furnished !== "boolean") {
      return NextResponse.json(
        {
          success: false,
          message: "furnished is required for long_term/mid_term units",
        },
        { status: 400 }
      );
    }

    // Create unit
    const unit = await Unit.create({
      Space_id,
      Space_name,
      Minimum_Stay_Days:
        Minimum_Stay_Days === undefined ? 1 : Minimum_Stay_Days,
      description,
      rentalType,
      bedrooms: bedrooms === undefined ? 2 : bedrooms,
      pricePerMonth,
      currency: currency || "USD",
      furnished,
      images: images ?? [],
      amenities: amenities ?? [],
      owner,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Unit created successfully",
        data: unit,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/units error:", error);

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

    // Mongoose validation errors
    if (
      typeof error === "object" &&
      error !== null &&
      "name" in error &&
      error.name === "ValidationError"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unit validation failed",
          errors: Object.values(
            (error as { errors: Record<string, { message: string }> }).errors
          ).map((err) => err.message),
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create unit",
      },
      { status: 500 }
    );
  }
}
