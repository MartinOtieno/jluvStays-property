
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { connectDB } from "@/lib/db";
import StaffProfile from "@/models/StaffProfile";
import User from "@/models/User";
import mongoose from "mongoose";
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

// PUT /api/staff/[id]
// Update staff profile
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const auth = await requireAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid staff profile ID",
        },
        { status: 400 }
      );
    }

    const body = await req.json();

    // Only allow fields that belong to StaffProfile
    const allowedFields = [
      "employeeNumber",
      "position",
      "department",
      "hireDate",
      "salary",
      "emergencyContact",
      "order",
      "isActive",
    ];

    const updates: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields provided for update",
        },
        { status: 400 }
      );
    }

    // Validate position
    if (updates.position !== undefined) {
      const position = String(updates.position).trim();

      if (!position || position.length > 80) {
        return NextResponse.json(
          {
            success: false,
            message: "Position must contain 1–80 characters",
          },
          { status: 400 }
        );
      }

      updates.position = position;
    }

    // Validate employee number
    if (updates.employeeNumber !== undefined) {
      const employeeNumber = String(updates.employeeNumber).trim();

      if (!employeeNumber) {
        return NextResponse.json(
          {
            success: false,
            message: "Employee number cannot be empty",
          },
          { status: 400 }
        );
      }

      const duplicate = await StaffProfile.findOne({
        employeeNumber,
        _id: { $ne: id },
      });

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            message: "Employee number already in use",
          },
          { status: 409 }
        );
      }

      updates.employeeNumber = employeeNumber;
    }

    // Validate hire date
    if (updates.hireDate !== undefined) {
      const hireDate = new Date(String(updates.hireDate));

      if (Number.isNaN(hireDate.getTime())) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid hire date",
          },
          { status: 400 }
        );
      }

      updates.hireDate = hireDate;
    }

    // Validate salary
    if (updates.salary !== undefined) {
      const salary = Number(updates.salary);

      if (!Number.isFinite(salary) || salary < 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Salary must be a valid non-negative number",
          },
          { status: 400 }
        );
      }

      updates.salary = salary;
    }

    // Validate order
    if (updates.order !== undefined) {
      const order = Number(updates.order);

      if (!Number.isInteger(order) || order < 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid staff display order",
          },
          { status: 400 }
        );
      }

      updates.order = order;
    }

    // Validate isActive
    if (
      updates.isActive !== undefined &&
      typeof updates.isActive !== "boolean"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "isActive must be true or false",
        },
        { status: 400 }
      );
    }

    const updated = await StaffProfile.findByIdAndUpdate(
      id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    ).populate({
      path: "user",
      select: "name email phone photo gender role",
    });

    if (!updated) {
      return NextResponse.json(
        {
          success: false,
          message: "Staff profile not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Staff profile updated successfully",
        data: updated,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("PUT /api/staff/[id] error:", error);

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

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update staff profile",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/staff/[id]
// Remove staff profile and convert the linked user to guest
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const auth = await requireAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid staff profile ID",
        },
        { status: 400 }
      );
    }

    const profile = await StaffProfile.findById(id);

    if (!profile) {
      return NextResponse.json(
        {
          success: false,
          message: "Staff profile not found",
        },
        { status: 404 }
      );
    }

    if (!profile.user) {
      return NextResponse.json(
        {
          success: false,
          message: "Staff profile has no linked user",
        },
        { status: 400 }
      );
    }

    const user = await User.findById(profile.user);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Linked user account not found",
        },
        { status: 404 }
      );
    }

    // Keep the user account and associated records.
    // Only remove the staff profile and change the access role.
    user.role = "guest";
    await user.save();

    await StaffProfile.findByIdAndDelete(id);

    return NextResponse.json(
      {
        success: true,
        message: "Staff profile removed and user converted to guest",
        data: {
          userId: user._id,
          role: user.role,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DELETE /api/staff/[id] error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to remove staff profile",
      },
      { status: 500 }
    );
  }
}
