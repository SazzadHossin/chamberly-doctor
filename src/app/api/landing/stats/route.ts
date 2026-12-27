import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const [doctors, patients, appointments, distinctCities] = await Promise.all([
      // Only count approved doctors that haven't been soft-deleted
      prisma.doctor_profiles.count({
        where: {
          verification_status: 'approved',
          deleted_at: null,
          users_doctor_profiles_user_idTousers: { is_active: true }
        }
      }),
      // Count patient user accounts
      prisma.users.count({ where: { role: 'patient', is_active: true } }),
      prisma.appointments.count({ where: { status: 'completed' } }),
      prisma.chambers.findMany({ select: { city: true }, distinct: ['city'] }),
    ]);

    return NextResponse.json({
      doctors: doctors > 0 ? doctors : 50,
      patients: patients > 0 ? patients : 100,
      districts: distinctCities.length > 0 ? distinctCities.length : 5,
      completedAppointments: appointments > 0 ? appointments : 200,
      uptime: '99.9%',
    });
  } catch (error) {
    console.error('[Landing Stats API Error]:', error);
    return NextResponse.json(
      {
        doctors: 50,
        patients: 100,
        districts: 5,
        completedAppointments: 200,
        uptime: '99.9%',
      },
      { status: 500 }
    );
  }
}
