import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { isRateLimited, getClientIp } from '@/lib/rate-limit';
import { normalizePhone } from '@/lib/phone';
import { sendEmail } from '@/lib/email';

const contactSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  email: z.string().email().optional().or(z.literal('')),
  bmdc: z.string().min(2),
  specialty: z.string().optional(),
  city: z.string().optional(),
  message: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    // 0. Enforce rate limiting to prevent spam (max 5 requests per minute per IP)
    const clientIp = getClientIp(request);
    if (await isRateLimited(clientIp, 'contact_form', 5, 60)) {
      return NextResponse.json(
        { error: 'Too many contact requests. Please try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const result = contactSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json({ error: 'Validation failed' }, { status: 400 });
    }

    const data = result.data;
    const cleanPhone = normalizePhone(data.phone) || data.phone.trim();
    const cleanEmail = data.email?.trim() || null;
    const leadId = crypto.randomUUID();

    // 1. Audit Log Persistence (permanent lead tracking)
    await prisma.audit_logs.create({
      data: {
        action: 'contact_form_submission',
        entity: 'lead',
        entity_id: leadId,
        payload: {
          name: data.name.trim(),
          phone: cleanPhone,
          email: cleanEmail,
          bmdc: data.bmdc.trim(),
          specialty: data.specialty?.trim() || null,
          city: data.city?.trim() || null,
          message: data.message?.trim() || null,
        },
        ip_address: clientIp,
      },
    });

    // 2. Create support ticket for admin visibility
    let targetUserId: string | null = null;
    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [
          { mobile: cleanPhone },
          ...(cleanEmail ? [{ email: cleanEmail }] : []),
        ],
      },
      select: { id: true },
    });

    if (existingUser) {
      targetUserId = existingUser.id;
    } else {
      const adminUser = await prisma.users.findFirst({
        where: { role: 'admin' },
        select: { id: true },
      });
      targetUserId = adminUser?.id || null;
    }

    const cleanName = data.name.trim();
    const displayName = cleanName.toLowerCase().startsWith('dr.') || cleanName.toLowerCase().startsWith('dr ')
      ? cleanName
      : `Dr. ${cleanName}`;

    if (targetUserId) {
      await prisma.support_tickets.create({
        data: {
          user_id: targetUserId,
          type: 'inquiry',
          subject: `Doctor Inquiry: ${displayName} (BMDC: ${data.bmdc.trim()})`,
          message: `Doctor Contact Request Details:\nName: ${displayName}\nBMDC: ${data.bmdc.trim()}\nPhone: ${cleanPhone}\nEmail: ${cleanEmail || 'N/A'}\nSpecialty: ${data.specialty?.trim() || 'N/A'}\nCity: ${data.city?.trim() || 'N/A'}\nMessage: ${data.message?.trim() || 'N/A'}`,
          status: 'open',
        },
      });
    }

    // 3. Asynchronous Email notification to admin (if configured)
    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER;
    if (adminEmail && process.env.SMTP_HOST && process.env.SMTP_USER) {
      sendEmail({
        to: adminEmail,
        subject: `New Doctor Contact Inquiry: Dr. ${data.name.trim()} (BMDC: ${data.bmdc.trim()})`,
        text: `New contact request received:\nName: ${data.name.trim()}\nPhone: ${cleanPhone}\nEmail: ${cleanEmail || 'N/A'}\nBMDC: ${data.bmdc.trim()}\nSpecialty: ${data.specialty?.trim() || 'N/A'}\nCity: ${data.city?.trim() || 'N/A'}\nMessage: ${data.message?.trim() || 'N/A'}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2 style="color: #2563eb;">New Doctor Inquiry - Chamberly</h2>
            <table style="width: 100%; max-width: 500px; border-collapse: collapse;">
              <tr><td style="padding: 8px; font-weight: bold;">Name:</td><td style="padding: 8px;">Dr. ${data.name.trim()}</td></tr>
              <tr><td style="padding: 8px; font-weight: bold;">BMDC Number:</td><td style="padding: 8px;">${data.bmdc.trim()}</td></tr>
              <tr><td style="padding: 8px; font-weight: bold;">Phone:</td><td style="padding: 8px;"><a href="tel:${cleanPhone}">${cleanPhone}</a></td></tr>
              <tr><td style="padding: 8px; font-weight: bold;">Email:</td><td style="padding: 8px;">${cleanEmail || 'N/A'}</td></tr>
              <tr><td style="padding: 8px; font-weight: bold;">Specialty:</td><td style="padding: 8px;">${data.specialty?.trim() || 'N/A'}</td></tr>
              <tr><td style="padding: 8px; font-weight: bold;">City:</td><td style="padding: 8px;">${data.city?.trim() || 'N/A'}</td></tr>
              <tr><td style="padding: 8px; font-weight: bold;">Message:</td><td style="padding: 8px;">${data.message?.trim() || 'N/A'}</td></tr>
            </table>
          </div>
        `,
      }).catch((err) => console.error('Failed to dispatch contact notification email:', err));
    }

    return NextResponse.json({
      message: 'Contact request received. We will verify your BMDC and reach out within 1 business day.',
    });
  } catch (error) {
    console.error('Contact API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
