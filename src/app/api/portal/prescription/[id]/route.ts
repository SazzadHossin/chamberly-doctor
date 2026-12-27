import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { verifyUserSession } from '@/lib/auth';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Authenticate the caller
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get('token')?.value;
    if (!tokenCookie) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyUserSession(tokenCookie);
    if (!payload || payload.role !== 'patient') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const prescription = await prisma.prescriptions.findUnique({
      where: { id },
      include: {
        appointments: {
          include: {
            patient_profiles: {
              include: { users_patient_profiles_user_idTousers: true }
            },
            chambers: {
              include: {
                doctor_profiles: {
                  include: {
                    users_doctor_profiles_user_idTousers: true,
                    specialties: true,
                  }
                }
              }
            }
          }
        }
      },
    });

    if (!prescription) {
      return NextResponse.json({ error: 'Prescription not found' }, { status: 404 });
    }

    // Enforce patient ownership: verify direct profile ownership or registered dependent
    let isAuthorized = false;

    // 1. Direct profile ownership
    const directOwnerUserId = prescription.appointments?.patient_profiles?.user_id;
    if (directOwnerUserId && directOwnerUserId === payload.userId) {
      isAuthorized = true;
    }

    // 2. Also check via session patientProfileId if available
    if (!isAuthorized && payload.patientProfileId && payload.patientProfileId === prescription.patient_id) {
      isAuthorized = true;
    }

    // 3. Registered family dependent
    if (!isAuthorized) {
      const dependentLink = await prisma.patient_dependents.findUnique({
        where: {
          primary_user_id_dependent_patient_profile_id: {
            primary_user_id: payload.userId,
            dependent_patient_profile_id: prescription.patient_id,
          },
        },
      });
      if (dependentLink) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Forbidden: You do not have permission to view this prescription' },
        { status: 403 }
      );
    }

    const chamber = prescription.appointments?.chambers;
    const docProfile = chamber?.doctor_profiles;
    const docUser = docProfile?.users_doctor_profiles_user_idTousers;
    const patProfile = prescription.appointments?.patient_profiles;
    const patUser = patProfile?.users_patient_profiles_user_idTousers;

    // Normalize symptoms, diagnosis, advice, medicines, investigations
    const symptomsList = Array.isArray(prescription.symptoms)
      ? prescription.symptoms
      : typeof prescription.symptoms === 'string' && prescription.symptoms
      ? [prescription.symptoms]
      : [];

    const diagnosisList = Array.isArray(prescription.diagnosis)
      ? prescription.diagnosis
      : typeof prescription.diagnosis === 'string' && prescription.diagnosis
      ? [prescription.diagnosis]
      : [];

    const adviceList = Array.isArray(prescription.advice)
      ? prescription.advice
      : typeof prescription.advice === 'string' && prescription.advice
      ? [prescription.advice]
      : [];

    const rawInvestigations = Array.isArray(prescription.investigations)
      ? prescription.investigations
      : [];

    const rawMedicines = Array.isArray(prescription.medicines)
      ? prescription.medicines
      : [];

    const mappedPrescription = {
      ...prescription,
      symptoms: symptomsList,
      diagnosis: diagnosisList,
      diagnoses: diagnosisList.map((d: any) => (typeof d === 'string' ? { name: d } : d)),
      advice: adviceList,
      investigations: rawInvestigations.map((inv: any) => {
        if (typeof inv === 'string') return { name: inv, custom_test_name: inv };
        return {
          ...inv,
          name: inv.name || inv.custom_test_name || inv.investigation?.name_en || '',
          custom_test_name: inv.custom_test_name || inv.name || '',
          note: inv.note || '',
        };
      }),
      items: rawMedicines.map((m: any) => ({
        ...m,
        brand_name: m.brand_name || m.medicine?.brand_name || m.custom_medicine_name || '',
        generic_name: m.generic_name || m.medicine?.generic_name || '',
        dose: m.dosage || m.dose || '',
        dosage: m.dosage || m.dose || '',
        duration: m.duration || '',
        instructions: m.instruction || m.instructions || '',
        form: m.form || '',
        strength: m.strength || '',
      })),
      doctor: {
        name: docUser?.full_name || 'Doctor',
        full_name: docUser?.full_name || 'Doctor',
        full_name_en: docUser?.full_name || 'Doctor',
        full_name_bn: docProfile?.full_name_bn || docUser?.full_name || 'Doctor',
        specialty: docProfile?.specialties?.name || '',
        degrees: docProfile?.degrees || '',
        education: docProfile?.degrees || '',
        bmdc_number: docProfile?.bmdc_reg_number || '',
        bmdc_reg_number: docProfile?.bmdc_reg_number || '',
      },
      patient: {
        name: patProfile?.full_name || patUser?.full_name || 'Patient',
        name_en: patProfile?.full_name || patUser?.full_name || 'Patient',
        full_name: patProfile?.full_name || patUser?.full_name || 'Patient',
        age: patProfile?.age_at_registration ?? null,
        gender: patProfile?.gender || null,
        mobile: patProfile?.mobile || patUser?.mobile || '',
      },
      chamber: {
        name: chamber?.name || '',
        name_en: chamber?.name || '',
        address: chamber?.address || '',
        address_en: chamber?.address || '',
        city: chamber?.city || '',
        phone: chamber?.phone || '',
      },
      appointment: {
        ...prescription.appointments,
        chamber: chamber ? {
          name: chamber.name,
          name_en: chamber.name,
          address: chamber.address,
          address_en: chamber.address,
          city: chamber.city,
          phone: chamber.phone,
        } : null,
      },
    };

    return NextResponse.json({ prescription: mappedPrescription });
  } catch (error) {
    console.error('Portal prescription fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
