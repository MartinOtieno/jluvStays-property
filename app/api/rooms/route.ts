
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Room from "@/models/Room";
import Unit from "@/models/Unit";
import Booking from "@/models/Booking";
import { isAdminOrStaff } from "@/lib/roles";

type BlockingBookingStatus = "pending" | "confirmed";

const BOOKING_STATUSES: BlockingBookingStatus[] = [
  "pending",
  "confirmed",
];

const ROOM_STATUSES = ["active", "inactive"] as const;

function parsePrice(value: string | null): number | null {
  if (value === null || value.trim() === "") return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : NaN;
}

function parseDateRange(moveIn: string | null, moveOut: string | null) {
  if (!moveIn && !moveOut) return null;
  if (!moveIn || !moveOut) return false;

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!datePattern.test(moveIn) || !datePattern.test(moveOut)) {
    return false;
  }

  const start = new Date(`${moveIn}T00:00:00.000Z`);
  const end = new Date(`${moveOut}T00:00:00.000Z`);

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

// GET /api/rooms
//
// Query parameters:
// minPrice=500
// maxPrice=2000
// moveIn=2026-12-20
// moveOut=2027-01-20
// status=active | inactive | all
// unit=OPTIONAL_PARENT_UNIT_ID
//
// Only Rooms belonging to active short-term Units are returned.
// Price filtering uses each Room's pricePerMonth.
// Availability is checked against bookings for each Room.
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);

    const minPrice = parsePrice(searchParams.get("minPrice"));
    const maxPrice = parsePrice(searchParams.get("maxPrice"));
    const moveIn = searchParams.get("moveIn");
    const moveOut = searchParams.get("moveOut");
    const status = searchParams.get("status") ?? "active";
    const unitId = searchParams.get("unit");

    if (
      !["active", "inactive", "all"].includes(status)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid room status filter" },
        { status: 400 }
      );
    }

    if (unitId && !mongoose.Types.ObjectId.isValid(unitId)) {
      return NextResponse.json(
        { success: false, message: "Invalid unit ID" },
        { status: 400 }
      );
    }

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

    const dateRange = parseDateRange(moveIn, moveOut);

    if (dateRange === false) {
      return NextResponse.json(
        { success: false, message: "Invalid moveIn/moveOut date range" },
        { status: 400 }
      );
    }

    // Find eligible parent Units first.
    const unitFilter: Record<string, any> = {
      rentalType: "short_term",
      status: "active",
    };

    if (unitId) {
      unitFilter._id = new mongoose.Types.ObjectId(unitId);
    }

    const activeUnits = await Unit.find(unitFilter).select("_id");
    const activeUnitIds = activeUnits.map((unit) => unit._id);

    if (activeUnitIds.length === 0) {
      return NextResponse.json(
        { success: true, count: 0, data: [] },
        { status: 200 }
      );
    }

    const roomFilter: Record<string, any> = {
      unit: { $in: activeUnitIds },
    };

    if (status !== "all") {
      roomFilter.status = status;
    }

    const priceFilter = getPriceFilter(minPrice, maxPrice);

    if (priceFilter) {
      roomFilter.pricePerMonth = priceFilter;
    }

    let rooms = await Room.find(roomFilter)
      .populate(
        "unit",
        "Space_name Space_id description bedrooms amenities rentalType status"
      )
      .sort({ createdAt: -1 });

    // Remove any Room whose populated parent Unit is missing,
    // inactive, or not short-term.
    rooms = rooms.filter((room) => {
      const parent = room.unit as any;

      return (
        parent &&
        parent.rentalType === "short_term" &&
        parent.status === "active"
      );
    });

    // Remove Rooms with overlapping pending or confirmed bookings.
    // Date intervals use [moveIn, moveOut).
    if (dateRange && rooms.length > 0) {
      const roomIds = rooms.map((room) => room._id);

      const bookedRoomIds = await Booking.distinct("room", {
        room: { $in: roomIds },
        status: { $in: BOOKING_STATUSES },
        moveInDate: { $lt: dateRange.end },
        moveOutDate: { $gt: dateRange.start },
      });

      const bookedRoomSet = new Set(
        bookedRoomIds.map((id) => id.toString())
      );

      rooms = rooms.filter(
        (room) => !bookedRoomSet.has(room._id.toString())
      );
    }

    return NextResponse.json(
      {
        success: true,
        count: rooms.length,
        data: rooms,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/rooms error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch rooms" },
      { status: 500 }
    );
  }
}

// POST /api/rooms
// Admin/staff only.
// Rooms can only belong to active short-term Units.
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
        {
          success: false,
          message: "You don't have permission to create rooms",
        },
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
      unit,
      label,
      description,
      pricePerMonth,
      currency,
      furnished,
      images,
      amenities,
    } = body;

    if (
      !unit ||
      typeof unit !== "string" ||
      !mongoose.Types.ObjectId.isValid(unit)
    ) {
      return NextResponse.json(
        { success: false, message: "A valid unit ID is required" },
        { status: 400 }
      );
    }

    if (
      typeof label !== "string" ||
      !label.trim() ||
      typeof description !== "string" ||
      !description.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Room label and description are required",
        },
        { status: 400 }
      );
    }

    const monthlyPrice = Number(pricePerMonth);

    if (!Number.isFinite(monthlyPrice) || monthlyPrice <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "pricePerMonth must be greater than zero",
        },
        { status: 400 }
      );
    }

    const parentUnit = await Unit.findById(unit).select(
      "_id rentalType status"
    );

    if (!parentUnit) {
      return NextResponse.json(
        { success: false, message: "Parent Unit not found" },
        { status: 404 }
      );
    }

    if (parentUnit.rentalType !== "short_term") {
      return NextResponse.json(
        {
          success: false,
          message: "Rooms can only be created under short-term Units",
        },
        { status: 400 }
      );
    }

    if (parentUnit.status !== "active") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Cannot add a room to an inactive or archived Unit",
        },
        { status: 400 }
      );
    }

    const room = await Room.create({
      unit: parentUnit._id,
      label: label.trim(),
      description: description.trim(),
      pricePerMonth: monthlyPrice,
      currency: currency || "USD",
      furnished: furnished ?? true,
      images: Array.isArray(images) ? images : [],
      amenities: Array.isArray(amenities) ? amenities : [],
    });

    return NextResponse.json(
      {
        success: true,
        message: "Room created successfully",
        data: room,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("POST /api/rooms error:", error);

    if (
      error instanceof mongoose.Error.ValidationError ||
      (error as { code?: number })?.code === 11000
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            error instanceof Error
              ? error.message
              : "A room with this label already exists in this Unit",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create room" },
      { status: 500 }
    );
  }
}
