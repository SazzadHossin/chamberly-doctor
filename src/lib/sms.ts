/**
 * SMS Gateway Helper Library — Chamberly Doctor V1
 *
 * V1 Architecture:
 * - BulkSMSBD only (single provider, no failover)
 * - OTP authentication SMS only (quota system removed)
 * - Modular design: add additional providers in sendViaBulkSmsBd() when needed
 */

import { prisma } from '@/lib/prisma';

export type SmsMessageType = 'OTP' | 'APPOINTMENT' | 'REMINDER' | 'SYSTEM_ALERT';
export type SmsProviderType = 'BULKSMSBD' | 'GREENWEB' | 'MOCK';
export type SmsStatusType = 'SUCCESS' | 'FAILED' | 'PENDING';

export interface SmsResult {
  success: boolean;
  messageId?: string;
  error?: string;
  providerUsed?: string;
}

/**
 * Sends an SMS via BulkSMSBD (V1 single provider).
 */
async function sendViaBulkSmsBd(
  apiKey: string,
  senderId: string | undefined,
  phone: string,
  message: string
): Promise<SmsResult> {
  let formattedPhone = phone.replace(/\D/g, '');
  if (formattedPhone.length === 11 && formattedPhone.startsWith('01')) {
    formattedPhone = '88' + formattedPhone;
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    senderid: senderId || '',
    number: formattedPhone,
    message: message,
  });

  const response = await fetch(`https://bulksmsbd.net/api/smsapi?${params.toString()}`, {
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error(`BulkSMSBD HTTP ${response.status}`);
  }

  const data = await response.json();
  const success =
    data.response_code === 202 ||
    data.success === true ||
    String(data.success_message).toLowerCase().includes('success');

  return {
    success,
    messageId: success ? data.success_log || `bulksmsbd-${Date.now()}` : undefined,
    error: success ? undefined : data.error_message || JSON.stringify(data),
    providerUsed: 'BULKSMSBD',
  };
}

/**
 * Sends an SMS via Greenweb.
 */
async function sendViaGreenweb(
  token: string,
  senderId: string | undefined,
  phone: string,
  message: string
): Promise<SmsResult> {
  let formattedPhone = phone.replace(/\D/g, '');
  if (formattedPhone.length === 11 && formattedPhone.startsWith('01')) {
    formattedPhone = '88' + formattedPhone;
  }

  const params = new URLSearchParams({
    token: token,
    to: formattedPhone,
    message: message,
    json: '1',
  });

  const response = await fetch(`https://api.greenweb.com.bd/api.php?${params.toString()}`, {
    method: 'GET',
  });

  if (!response.ok) {
    throw new Error(`GreenWeb HTTP ${response.status}`);
  }

  const data = await response.json();
  const firstRes = Array.isArray(data) ? data[0] : data;
  const success = firstRes && (
    firstRes.status === 'SUCCESS' || 
    firstRes.statuscode === '200' || 
    String(firstRes.status).toLowerCase().includes('success')
  );

  return {
    success: !!success,
    messageId: success ? firstRes.msgid || `greenweb-${Date.now()}` : undefined,
    error: success ? undefined : firstRes.error || firstRes.error_msg || JSON.stringify(data),
    providerUsed: 'GREENWEB',
  };
}

/**
 * Primary SMS sender — BulkSMSBD only for V1 (OTP authentication only).
 */
export async function sendSms(
  phone: string,
  message: string,
  type: SmsMessageType = 'OTP',
  doctorId?: string | null
): Promise<SmsResult> {
  let success = false;
  let providerMsgId: string | null = null;
  let errorMsg: string | null = null;

  // Use MOCK provider in test/development when credentials are absent
  // Load settings dynamically from the database if they exist
  let activeProvider = 'BULKSMSBD';
  let dbApiKey: string | null = null;
  let dbSenderId: string | null = null;

  try {
    const providerSetting = await prisma.system_configs.findUnique({
      where: { key: 'SMS_PROVIDER' },
    });
    if (providerSetting) activeProvider = String(providerSetting.value);

    if (activeProvider === 'GREENWEB') {
      const apiKeySetting = await prisma.system_configs.findUnique({
        where: { key: 'GREENWEB_API_KEY' },
      });
      const senderIdSetting = await prisma.system_configs.findUnique({
        where: { key: 'GREENWEB_SENDER_ID' },
      });
      if (apiKeySetting) dbApiKey = String(apiKeySetting.value);
      if (senderIdSetting) dbSenderId = String(senderIdSetting.value);
    } else {
      const apiKeySetting = await prisma.system_configs.findUnique({
        where: { key: 'BULKSMSBD_API_KEY' },
      });
      const senderIdSetting = await prisma.system_configs.findUnique({
        where: { key: 'BULKSMSBD_SENDER_ID' },
      });
      if (apiKeySetting) dbApiKey = String(apiKeySetting.value);
      if (senderIdSetting) dbSenderId = String(senderIdSetting.value);
    }
  } catch (err) {
    console.error('[SMS] Failed to load settings from DB:', err);
  }

  const apiKey = dbApiKey || (activeProvider === 'GREENWEB' ? process.env.GREENWEB_API_KEY : (process.env.BULKSMSBD_API_KEY || process.env.SMS_API_KEY));
  const senderId = dbSenderId || (activeProvider === 'GREENWEB' ? process.env.GREENWEB_SENDER_ID : (process.env.BULKSMSBD_SENDER_ID || process.env.SMS_SENDER_ID));
  const useMock = !apiKey || apiKey === 'your_api_key_here' || apiKey === 'your_greenweb_token_here' || process.env.NODE_ENV === 'test';
  
  // Quota check if doctorId is provided and type is not OTP/SYSTEM_ALERT
  if (doctorId && type !== 'OTP' && type !== 'SYSTEM_ALERT') {
    const doctor = await prisma.doctor_profiles.findUnique({
      where: { id: doctorId },
      select: { sms_balance: true },
    });
    
    if (!doctor) {
      return { success: false, error: 'Doctor not found for quota check', providerUsed: 'NONE' };
    }
    
    if (doctor.sms_balance <= 0) {
      return { success: false, error: 'Insufficient SMS balance', providerUsed: 'NONE' };
    }
  }
  
  const providerUsed: SmsProviderType = useMock
    ? 'MOCK'
    : activeProvider === 'GREENWEB'
      ? 'GREENWEB'
      : 'BULKSMSBD';

  if (useMock) {
    // Simulate delivery in development/test
    await new Promise((resolve) => setTimeout(resolve, 80));
    success = true;
    providerMsgId = `mock-${Date.now()}`;
  } else {
    try {
      if (activeProvider === 'GREENWEB') {
        const result = await sendViaGreenweb(apiKey!, senderId || undefined, phone, message);
        success = result.success;
        providerMsgId = result.messageId || null;
        errorMsg = result.error || null;
      } else {
        const result = await sendViaBulkSmsBd(apiKey!, senderId || undefined, phone, message);
        success = result.success;
        providerMsgId = result.messageId || null;
        errorMsg = result.error || null;
      }
    } catch (error) {
      errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[SMS] ${activeProvider} delivery failed:`, error);
    }
  }

  // Deduct quota if successfully sent for doctor
  if (success && doctorId && type !== 'OTP' && type !== 'SYSTEM_ALERT') {
    try {
      await prisma.doctor_profiles.update({
        where: { id: doctorId },
        data: { sms_balance: { decrement: 1 } },
      });
    } catch (err) {
      console.error('[SMS] Failed to deduct SMS balance:', err);
    }
  }

  // Log SMS
  try {
    await prisma.sms_logs.create({
      data: {
        phone,
        message_type: type,
        message_preview: message,
        status: success ? 'SUCCESS' : 'FAILED',
        provider_used: providerUsed,
        doctor_id: doctorId || null,
      }
    });
  } catch (err) {
    console.error('[SMS] Failed to log SMS to sms_logs:', err);
  }

  return {
    success,
    messageId: providerMsgId || undefined,
    error: errorMsg || undefined,
    providerUsed: providerUsed,
  };
}
