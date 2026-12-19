
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { connectDB } from "@/lib/db";
import StaffProfile from "@/models/StaffProfile";
import User from "@/models/User";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

async function requireAdmin() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      authorized: false,
      status: 401,
      message: "Unauthorized. Please log in.",
    };
  }

  const user = session.user as { id?: string; role?: string };

  if (user.role !== "admin") {
    return {
      authorized: false,
      status: 403,
      message: "Admin access required.",
    };
  }

  return { authorized: true };
}

// GET /api/staff
// Fetch all staff profiles
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const auth = await requireAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get("activeOnly");

    const filter =
      activeOnly === "true" ? { isActive: true } : {};

    const staff = await StaffProfile.find(filter)
      .populate({
        path: "user",
        select: "name email phone photo gender role",
      })
      .sort({ order: 1, createdAt: -1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        count: staff.length,
        data: staff,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/staff error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch staff",
      },
      { status: 500 }
    );
  }
}

// POST /api/staff
// Create a staff profile and promote the linked user
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const auth = await requireAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const body = await req.json();

    const {
      userId,
      employeeNumber,
      position,
      department,
      hireDate,
      salary,
      emergencyContact,
      order,
    } = body;

    // Validate required fields
    if (!userId || !employeeNumber || !position || !hireDate) {
      return NextResponse.json(
        {
          success: false,
          message:
            "userId, employeeNumber, position and hireDate are required",
        },
        { status: 400 }
      );
    }

    const trimmedEmployeeNumber = String(employeeNumber).trim();
    const trimmedPosition = String(position).trim();

    if (!trimmedEmployeeNumber) {
      return NextResponse.json(
        { success: false, message: "Employee number cannot be empty" },
        { status: 400 }
      );
    }

    if (trimmedPosition.length === 0) {
      return NextResponse.json(
        { success: false, message: "Position cannot be empty" },
        { status: 400 }
      );
    }

    if (trimmedPosition.length > 80) {
      return NextResponse.json(
        {
          success: false,
          message: "Position must be 80 characters or fewer",
        },
        { status: 400 }
      );
    }

    // Validate hire date
    const parsedHireDate = new Date(hireDate);

    if (Number.isNaN(parsedHireDate.getTime())) {
      return NextResponse.json(
        { success: false, message: "Invalid hire date" },
        { status: 400 }
      );
    }

    // Validate salary
    const parsedSalary = Number(salary ?? 0);

    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      return NextResponse.json(
        { success: false, message: "Invalid salary amount" },
        { status: 400 }
      );
    }

    // Validate order
    const parsedOrder = Number(order ?? 0);

    if (!Number.isInteger(parsedOrder) || parsedOrder < 0) {
      return NextResponse.json(
        { success: false, message: "Invalid staff display order" },
        { status: 400 }
      );
    }

    // Check user exists
    const user = await User.findById(userId);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    // Prevent creating duplicate staff profiles
    const existingProfile = await StaffProfile.findOne({
      user: userId,
    });

    if (existingProfile) {
      return NextResponse.json(
        {
          success: false,
          message: "This user already has a staff profile",
        },
        { status: 409 }
      );
    }

    // Check employee number uniqueness
    const existingNumber = await StaffProfile.findOne({
      employeeNumber: trimmedEmployeeNumber,
    });

    if (existingNumber) {
      return NextResponse.json(
        {
          success: false,
          message: "Employee number already in use",
        },
        { status: 409 }
      );
    }

    // Create the staff profile first
    const profile = await StaffProfile.create({
      user: userId,
      employeeNumber: trimmedEmployeeNumber,
      position: trimmedPosition,
      department: String(department ?? "").trim(),
      hireDate: parsedHireDate,
      salary: parsedSalary,
      emergencyContact: emergencyContact || {},
      order: parsedOrder,
      isActive: true,
    });

    // Promote user to generic staff role
    try {
      await User.findByIdAndUpdate(userId, {
        $set: { role: "staff" },
      });
    } catch (promotionError) {
      // Roll back the profile if user promotion fails
      await StaffProfile.findByIdAndDelete(profile._id);
      throw promotionError;
    }

    const populated = await StaffProfile.findById(profile._id)
      .populate({
        path: "user",
        select: "name email phone photo gender role",
      })
      .lean();

    return NextResponse.json(
      {
        success: true,
        message: `${user.name} promoted to ${trimmedPosition} successfully`,
        data: populated,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/staff error:", error);

    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors || {})
        .map((e: any) => e.message)
        .join(", ");

      return NextResponse.json(
        {
          success: false,
          message: `Validation error: ${messages}`,
        },
        { status: 400 }
      );
    }

    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message: "A staff profile with these details already exists",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create staff profile",
      },
      { status: 500 }
    );
  }
}
