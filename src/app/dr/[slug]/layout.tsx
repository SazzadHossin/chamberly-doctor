import { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { cache } from 'react';

const getDoctor = cache(async (slug: string) => {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(slug);
  const whereClause: any = isUuid
    ? { OR: [{ user_id: slug }, { id: slug }] }
    : { bmdc_reg_number: { equals: slug, mode: 'insensitive' } };

  return await prisma.doctor_profiles.findFirst({
    where: whereClause,
    include: {
      specialties: true,
      users_doctor_profiles_user_idTousers: true,
    },
  });
});

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params;
  const canonicalUrl = `https://chamberly.doctor/dr/${slug}`;

  try {
    const doctor = await getDoctor(slug);

    if (doctor) {
      const name = doctor.users_doctor_profiles_user_idTousers?.full_name || doctor.full_name_bn || 'Doctor';
      const specialty = doctor.specialties?.name || 'Specialist';
      const title = `Dr. ${name} - ${specialty} | Chamberly Doctor`;
      const description = `Book an appointment with Dr. ${name}. View chamber address, consultation schedule, and track live patient queue on Chamberly.`;
      
      return {
        title,
        description,
        alternates: { canonical: canonicalUrl },
        openGraph: {
          title,
          description,
          url: canonicalUrl,
          images: doctor.photo_url ? [{ url: doctor.photo_url }] : undefined,
        },
      };
    }

    return {
      title: 'Doctor Profile — Chamberly Doctor',
      alternates: { canonical: canonicalUrl },
    };
  } catch (error) {
    console.error('Error generating doctor metadata:', error);
    return {
      title: 'Doctor Booking Page — Chamberly Doctor',
      alternates: { canonical: canonicalUrl },
    };
  }
}

export default async function DoctorLayout(
  { children, params }: { children: React.ReactNode, params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const doctor = await getDoctor(slug).catch(() => null);

  let jsonLd = null;
  if (doctor) {
    const name = doctor.users_doctor_profiles_user_idTousers?.full_name || doctor.full_name_bn || 'Doctor';
    const specialty = doctor.specialties?.name || 'Specialist';
    
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Physician',
      name: `Dr. ${name}`,
      medicalSpecialty: specialty,
      image: doctor.photo_url || 'https://chamberly.doctor/default-avatar.png',
      url: `https://chamberly.doctor/dr/${slug}`,
    };
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}
