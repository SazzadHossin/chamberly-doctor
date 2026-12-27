import { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://chamberly.doctor';

  // Public static routes
  const routes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/portal`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/portal/search`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/claim`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ];

  // Verified & Active Public Doctor Profiles
  try {
    const doctors = await prisma.doctor_profiles.findMany({
      where: {
        verification_status: 'approved',
        deleted_at: null,
        users_doctor_profiles_user_idTousers: {
          is_active: true,
        },
      },
      select: {
        user_id: true,
        updated_at: true,
      },
    });

    const doctorRoutes = doctors
      .filter((doc) => Boolean(doc.user_id))
      .map((doc) => ({
        url: `${baseUrl}/dr/${doc.user_id}`,
        lastModified: doc.updated_at || new Date(),
        changeFrequency: 'weekly' as const,
        priority: 0.9,
      }));

    return [...routes, ...doctorRoutes];
  } catch (error) {
    console.error('Sitemap generation failed:', error);
    return routes;
  }
}
