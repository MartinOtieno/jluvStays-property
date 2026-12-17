
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Unit from "@/models/Unit";
import Room from "@/models/Room";
import Booking from "@/models/Booking";
import { isAdminOrStaff } from "@/lib/roles";

const RENTAL_TYPES = ["long_term", "mid_term", "short_term"];
const UNIT_STATUSES = ["active", "inactive", "archived", "all"];
const BOOKING_STATUSES = ["pending", "confirmed"];

function parsePrice(value: string | null): number | null {
  if (value === null || value.trim() === "") return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
}

function parseDateRange(moveIn: string | null, moveOut: string | null) {
  if (!moveIn && !moveOut) return null;
  if (!moveIn || !moveOut) return false;

  // Accept actual calendar dates in YYYY-MM-DD format.
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!datePattern.test(moveIn) || !datePattern.test(moveOut)) {
    return false;
  }

  const start = new Date(`${moveIn}T00:00:00.000Z`);
  const end = new Date(`${moveOut}T00:00:00.000Z`);

  // Reject invalid or normalized calendar dates.
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start.toISOString().slice(0, 10) !== moveIn ||
    end.toISOString().slice(0, 10) !== moveOut ||
    start >= end
  ) {
    return false;
  }

  return { start, end };
}

function getPriceFilter(
  minPrice: number | null,
  maxPrice: number | null
): Record<string, number> | null {
  if (minPrice === null && maxPrice === null) return null;

  const filter: Record<string, number> = {};

  if (minPrice !== null) filter.$gte = minPrice;
  if (maxPrice !== null) filter.$lte = maxPrice;

  return filter;
}

// GET /api/units
//
// Query parameters:
// rentalType=long_term
// rentalType=mid_term
// rentalType=long_term,mid_term
// minPrice=500
// maxPrice=2000
// moveIn=2026-12-20
// moveOut=2027-01-20
// status=active | inactive | archived | all
//
// Long/mid-term Units are filtered by their own monthly price.
// Short-term parent Units are included only when they have
// a matching active Room.
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);

    const rentalTypeParam = searchParams.get("rentalType");
    const minPrice = parsePrice(searchParams.get("minPrice"));
    const maxPrice = parsePrice(searchParams.get("maxPrice"));
    const moveIn = searchParams.get("moveIn");
    const moveOut = searchParams.get("moveOut");
    const status = searchParams.get("status") ?? "active";

    if (
      Number.isNaN(minPrice) ||
      Number.isNaN(maxPrice) ||
      (minPrice !== null &&
        maxPrice !== null &&
        minPrice > maxPrice)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid monthly price range" },
        { status: 400 }
      );
    }

    if (!UNIT_STATUSES.includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid Unit status filter" },
        { status: 400 }
      );
    }

    const dateRange = parseDateRange(moveIn, moveOut);

    if (dateRange === false) {
      return NextResponse.json(
        { success: false, message: "Invalid moveIn/moveOut date range" },
        { status: 400 }
      );
    }

    const filter: Record<string, any> = {};

    if (status !== "all") {
      filter.status = status;
    }

    if (rentalTypeParam) {
      const requestedTypes = rentalTypeParam
        .split(",")
        .map((type) => type.trim())
        .filter(Boolean);

      const invalidType = requestedTypes.some(
        (type) => !RENTAL_TYPES.includes(type)
      );

      if (invalidType || requestedTypes.length === 0) {
        return NextResponse.json(
          { success: false, message: "Invalid rentalType filter" },
          { status: 400 }
        );
      }

      filter.rentalType = { $in: requestedTypes };
    }

    let units = await Unit.find(filter).sort({ createdAt: -1 });

    const priceFilter = getPriceFilter(minPrice, maxPrice);

    // Apply monthly price filtering.
    if (priceFilter) {
      const longAndMidTermUnits = units.filter(
        (unit) => unit.rentalType !== "short_term"
      );

      const shortTermUnits = units.filter(
        (unit) => unit.rentalType === "short_term"
      );

      const matchingLongAndMidTerm = longAndMidTermUnits.filter(
        (unit) => {
          const price = Number(unit.pricePerMonth);

          return (
            Number.isFinite(price) &&
            (minPrice === null || price >= minPrice) &&
            (maxPrice === null || price <= maxPrice)
          );
        }
      );

      // A short-term parent Unit has no price of its own.
      // It qualifies only if at least one active Room matches the price.
      const matchingShortTermRoomUnitIds =
        shortTermUnits.length > 0
          ? await Room.distinct("unit", {
              unit: {
                $in: shortTermUnits.map((unit) => unit._id),
              },
              status: "active",
              pricePerMonth: priceFilter,
            })
          : [];

      const matchingShortTermIds = new Set(
        matchingShortTermRoomUnitIds.map((id) => id.toString())
      );

      units = [
        ...matchingLongAndMidTerm,
        ...shortTermUnits.filter((unit) =>
          matchingShortTermIds.has(unit._id.toString())
        ),
      ];
    }

    // Apply booking availability filtering.
    if (dateRange) {
      const longAndMidTermUnits = units.filter(
        (unit) => unit.rentalType !== "short_term"
      );

      const shortTermUnits = units.filter(
        (unit) => unit.rentalType === "short_term"
      );

      // Long/mid-term Units are unavailable if an overlapping
      // pending or confirmed booking references that Unit.
      const unavailableUnitIds =
        longAndMidTermUnits.length > 0
          ? await Booking.distinct("unit", {
              unit: {
                $in: longAndMidTermUnits.map((unit) => unit._id),
              },
              status: { $in: BOOKING_STATUSES },
              moveInDate: { $lt: dateRange.end },
              moveOutDate: { $gt: dateRange.start },
            })
          : [];

      const unavailableUnitSet = new Set(
        unavailableUnitIds.map((id) => id.toString())
      );

      const availableLongAndMidTerm = longAndMidTermUnits.filter(
        (unit) => !unavailableUnitSet.has(unit._id.toString())
      );

      // Short-term parent Units are available if at least one
      // matching active Room has no overlapping booking.
      let availableShortTermUnits: typeof units = [];

      if (shortTermUnits.length > 0) {
        const roomFilter: Record<string, any> = {
          unit: {
            $in: shortTermUnits.map((unit) => unit._id),
          },
          status: "active",
        };

        if (priceFilter) {
          roomFilter.pricePerMonth = priceFilter;
        }

        const activeRooms = await Room.find(roomFilter).select("_id unit");

        const roomIds = activeRooms.map((room) => room._id);

        const bookedRoomIds =
          roomIds.length > 0
            ? await Booking.distinct("room", {
                room: { $in: roomIds },
                status: { $in: BOOKING_STATUSES },
                moveInDate: { $lt: dateRange.end },
                moveOutDate: { $gt: dateRange.start },
              })
            : [];

        const bookedRoomSet = new Set(
          bookedRoomIds.map((id) => id.toString())
        );

        const unitsWithAvailableRooms = new Set(
          activeRooms
            .filter(
              (room) => !bookedRoomSet.has(room._id.toString())
            )
            .map((room) => room.unit.toString())
        );

        availableShortTermUnits = shortTermUnits.filter((unit) =>
          unitsWithAvailableRooms.has(unit._id.toString())
        );
      }

      units = [
        ...availableLongAndMidTerm,
        ...availableShortTermUnits,
      ];
    }

    // Keep results consistently sorted.
    units.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );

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
      { success: false, message: "Failed to fetch Units" },
      { status: 500 }
    );
  }
}

// POST /api/units
// Admin/staff only.
// Long-term and mid-term Units require pricePerMonth.
// Short-term parent Units must not have pricePerMonth;
// their individual Rooms carry their own monthly prices.
export async function POST(req: NextRequest) {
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
        { success: false, message: "You don't have permission to create Units" },
        { status: 403 }
      );
    }

    await connectDB();

    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    const {
      Space_id,
      Space_name,
      title,
      description,
      rentalType,
      bedrooms,
      Minimum_Stay_Days,
      pricePerMonth,
      currency,
      images,
      amenities,
      owner: requestedOwner,
    } = body;

    const name =
      typeof Space_name === "string" ? Space_name.trim() :
      typeof title === "string" ? title.trim() : "";

    if (!name || typeof description !== "string" || !description.trim()) {
      return NextResponse.json(
        { success: false, message: "Space name and description are required" },
        { status: 400 }
      );
    }

    if (!RENTAL_TYPES.includes(rentalType)) {
      return NextResponse.json(
        { success: false, message: "Invalid rentalType" },
        { status: 400 }
      );
    }

    const ownerId = requestedOwner || token.id || token.sub;

    if (!ownerId || !mongoose.Types.ObjectId.isValid(String(ownerId))) {
      return NextResponse.json(
        { success: false, message: "A valid owner ID is required" },
        { status: 400 }
      );
    }

    let monthlyPrice: number | undefined;

    if (rentalType === "short_term") {
      if (
        pricePerMonth !== undefined &&
        pricePerMonth !== null &&
        pricePerMonth !== ""
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Short-term Units must not have a Unit-level pricePerMonth. Set monthly prices on their Rooms.",
          },
          { status: 400 }
        );
      }
    } else {
      monthlyPrice = Number(pricePerMonth);

      if (!Number.isFinite(monthlyPrice) || monthlyPrice <= 0) {
        return NextResponse.json(
          {
            success: false,
            message: "pricePerMonth is required and must be greater than zero",
          },
          { status: 400 }
        );
      }
    }

    const roomCount = bedrooms === undefined ? 2 : Number(bedrooms);
    const minimumStay =
      Minimum_Stay_Days === undefined ? 1 : Number(Minimum_Stay_Days);

    if (
      !Number.isInteger(roomCount) ||
      roomCount < 0 ||
      !Number.isInteger(minimumStay) ||
      minimumStay < 1
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "bedrooms must be a non-negative integer and Minimum_Stay_Days must be a positive integer",
        },
        { status: 400 }
      );
    }

    const unit = await Unit.create({
      ...(Space_id !== undefined ? { Space_id } : {}),
      Space_name: name,
      description: description.trim(),
      rentalType,
      bedrooms: roomCount,
      Minimum_Stay_Days: minimumStay,
      ...(monthlyPrice !== undefined
        ? { pricePerMonth: monthlyPrice }
        : {}),
      currency: currency || "USD",
      images: Array.isArray(images) ? images : [],
      amenities: Array.isArray(amenities) ? amenities : [],
      owner: new mongoose.Types.ObjectId(String(ownerId)),
    });

    return NextResponse.json(
      {
        success: true,
        message: "Unit created successfully",
        data: unit,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("POST /api/units error:", error);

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
      { success: false, message: "Failed to create Unit" },
      { status: 500 }
    );
  }
}
