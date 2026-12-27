import { Client } from 'pg';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const connectionString = process.env.DATABASE_URL;

async function seedTestAccounts() {
  console.log('🚀 Seeding Test Accounts into Neon DB...');
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

  try {
    await client.connect();

    const adminPhone = process.env.NEXT_PUBLIC_ADMIN_PHONE || '+8801725388973';
    const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'sazzadhossinsojib21@gmail.com';
    const defaultPasswordHash = await bcrypt.hash('Admin@1234', 10);

    // 1. Super Admin User (role = 'admin')
    await client.query(
      `INSERT INTO users (mobile, password_hash, role, full_name, email, is_active)
       VALUES ($1, $2, 'admin', 'Super Admin', $3, true)
       ON CONFLICT (mobile) DO UPDATE SET role = 'admin', email = EXCLUDED.email;`,
      [adminPhone, defaultPasswordHash, adminEmail]
    );
    console.log('✅ Super Admin created');

    // 2. Support Staff User (role = 'support_staff')
    await client.query(
      `INSERT INTO users (mobile, password_hash, role, full_name, email, is_active)
       VALUES ('+8801700000001', $1, 'support_staff', 'Support Staff User', 'staff@chamberly.test', true)
       ON CONFLICT (mobile) DO NOTHING;`,
      [defaultPasswordHash]
    );
    console.log('✅ Support Staff created');

    // 3. Subscription Plan (Trial / Pro Plan)
    const planRes = await client.query(
      `INSERT INTO subscription_plans (code, name, monthly_price, max_chambers, max_assistants)
       VALUES ('solo_pro', 'Solo Pro Plan', 4499.00, 5, 5)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name RETURNING id;`
    );
    const planId = planRes.rows[0].id;

    // 4. Demo Doctor Account
    const docUserRes = await client.query(
      `INSERT INTO users (mobile, password_hash, role, full_name, email, is_active)
       VALUES ('+8801700000002', $1, 'doctor', 'Dr. Md. Rakan-Uz-Zaman', 'doctor@chamberly.test', true)
       ON CONFLICT (mobile) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id;`,
      [defaultPasswordHash]
    );

    const docUserId = docUserRes.rows[0].id;

    // Specialty
    const specRes = await client.query(
      `INSERT INTO specialties (name) VALUES ('Neurologist & Medicine Specialist')
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id;`
    );
    const specId = specRes.rows[0].id;

    // Doctor Profile
    const docProfileRes = await client.query(
      `INSERT INTO doctor_profiles (user_id, specialty_id, bmdc_reg_number, degrees, verification_status)
       VALUES ($1, $2, 'A-43521', 'MBBS (DMC), FCPS (Medicine), MD (Neurology)', 'approved')
       ON CONFLICT (bmdc_reg_number) DO UPDATE SET verification_status = 'approved'
       RETURNING id;`,
      [docUserId, specId]
    );
    const docProfileId = docProfileRes.rows[0].id;

    // Doctor Subscription (Active status so trigger permits chamber creation)
    const now = new Date();
    const futureDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    await client.query(
      `INSERT INTO subscriptions (doctor_id, plan_id, status, current_period_start, current_period_end)
       VALUES ($1, $2, 'active', $3, $4)
       ON CONFLICT (doctor_id) DO UPDATE SET status = 'active';`,
      [docProfileId, planId, now, futureDate]
    );

    // Doctor Chamber
    await client.query(
      `INSERT INTO chambers (doctor_id, name, address, city, phone, consultation_fee, followup_fee)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING;`,
      [docProfileId, 'Shibaloy Clinic', 'Madaripur Road, Shibaloy', 'Madaripur', '+8801700000002', 800.00, 500.00]
    );
    console.log('✅ Demo Doctor Profile, Subscription & Chamber created');

    // 5. Demo Patient Account
    const patientUserRes = await client.query(
      `INSERT INTO users (mobile, password_hash, role, full_name, email, is_active)
       VALUES ('+8801700000004', $1, 'patient', 'Md. Rahim Uddin', 'patient@chamberly.test', true)
       ON CONFLICT (mobile) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id;`,
      [defaultPasswordHash]
    );
    const patientUserId = patientUserRes.rows[0].id;

    await client.query(
      `INSERT INTO patient_profiles (user_id, full_name, mobile, gender, is_walk_in, created_by_user_id)
       VALUES ($1, 'Md. Rahim Uddin', '+8801700000004', 'male', false, $1)
       ON CONFLICT DO NOTHING;`,
      [patientUserId]
    );
    console.log('✅ Demo Patient Profile created');

    console.log('🎉 Seed Test Accounts completed successfully!');
  } catch (err) {
    console.error('❌ Error seeding test accounts:', err);
  } finally {
    await client.end();
  }
}

seedTestAccounts();
