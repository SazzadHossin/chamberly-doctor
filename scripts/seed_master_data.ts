import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import https from 'https';
import 'dotenv/config'; // Make sure to load env vars

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// A generic function to chunk arrays
function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// ----------------------------------------------------
// 1. Seed Medicines (From local CSV)
// ----------------------------------------------------
async function seedMedicines() {
  const filePath = path.join(process.cwd(), 'data', 'medicines.csv');
  
  if (!fs.existsSync(filePath)) {
    console.warn(`\n⚠️ Warning: ${filePath} not found. Skipping medicines seeding.`);
    console.warn(`Please download the dataset and place it in the data/ folder.\n`);
    return;
  }

  console.log('💊 Starting Medicines Seeding...');
  const csvData = fs.readFileSync(filePath, 'utf8');
  
  return new Promise<void>((resolve, reject) => {
    Papa.parse(csvData, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = results.data as any[];
        console.log(`Found ${rows.length} medicines in CSV.`);

        const formattedMedicines = rows.map((row) => ({
          generic_name: row['generic name'] || row.generic_name || '',
          brand_name: row['brand name'] || row.brand_name || row.name || 'Unknown',
          strength: row['strength'] || 'Unknown',
          form: row['dosage form'] || row.dosage_form || 'Unknown',
          manufacturer: row['manufacturer'] || row.company || 'Unknown',
          status: 'active',
        })).filter(m => m.brand_name && m.brand_name !== 'Unknown');

        const chunks = chunkArray(formattedMedicines, 5000);
        
        try {
          // Clear first if needed, but since it's >20k maybe skipDuplicates is better.
          // await prisma.drug_database.deleteMany({});
          for (let i = 0; i < chunks.length; i++) {
            await prisma.drug_database.createMany({
              data: chunks[i],
              skipDuplicates: true,
            });
            console.log(`✅ Inserted chunk ${i + 1}/${chunks.length} for medicines...`);
          }
          console.log('🎉 Medicines seeded successfully.');
          resolve();
        } catch (error) {
          console.error('❌ Error seeding medicines:', error);
          reject(error);
        }
      },
      error: (error: any) => {
        console.error('Error parsing CSV:', error);
        reject(error);
      }
    });
  });
}

// ----------------------------------------------------
// 2. Seed Diagnoses (Static Curated List)
// ----------------------------------------------------
async function seedDiagnoses() {
  console.log('🩺 Starting Diagnoses Seeding...');
  
  try {
    await prisma.diagnoses.deleteMany({});
    console.log('🗑️ Cleared old diagnoses.');

    const staticDiagnoses = [
      // Infectious Diseases
      'Fever', 'Viral Fever', 'Dengue Fever', 'Typhoid Fever', 'Malaria', 'Chikungunya', 'COVID-19', 'Tuberculosis (TB)', 'Cholera',
      // Cardiology
      'Hypertension', 'Ischemic Heart Disease (IHD)', 'Myocardial Infarction (MI)', 'Heart Failure', 'Arrhythmia', 'Angina Pectoris',
      // Endocrinology
      'Diabetes Mellitus (Type 1)', 'Diabetes Mellitus (Type 2)', 'Hypothyroidism', 'Hyperthyroidism', 'PCOS', 'Obesity',
      // Respiratory
      'Asthma', 'COPD', 'Pneumonia', 'Bronchitis', 'Allergic Rhinitis', 'Sinusitis', 'Upper Respiratory Tract Infection (URTI)', 'Lower Respiratory Tract Infection (LRTI)',
      // Gastroenterology
      'Acute Gastroenteritis', 'Peptic Ulcer Disease (PUD)', 'GERD', 'Irritable Bowel Syndrome (IBS)', 'Inflammatory Bowel Disease (IBD)', 'Fatty Liver', 'Cirrhosis of Liver', 'Acute Hepatitis', 'Cholecystitis', 'Hemorrhoids (Piles)', 'Anal Fissure', 'Appendicitis',
      // Nephrology / Urology
      'Urinary Tract Infection (UTI)', 'Chronic Kidney Disease (CKD)', 'Acute Kidney Injury (AKI)', 'Nephrotic Syndrome', 'Renal Calculus (Kidney Stone)', 'BPH',
      // Hematology
      'Anemia', 'Iron Deficiency Anemia', 'Thalassemia',
      // Neurology
      'Migraine', 'Tension Headache', 'Stroke', 'Epilepsy', "Parkinson's Disease", 'Peripheral Neuropathy', 'Vertigo',
      // Rheumatology / Orthopedics
      'Osteoarthritis', 'Rheumatoid Arthritis', 'Gout', 'Low Back Pain', 'Cervical Spondylosis', 'Lumbar Spondylosis', 'Osteoporosis',
      // Dermatology
      'Eczema', 'Scabies', 'Fungal Infection', 'Acne Vulgaris', 'Psoriasis', 'Urticaria', 'Cellulitis',
      // Psychiatry
      'Depression', 'Anxiety Disorder', 'Schizophrenia', 'Bipolar Disorder', 'Insomnia',
      // Gynecology & Obstetrics
      'Pregnancy', 'Antenatal Care', 'Postnatal Care', 'Ectopic Pregnancy', 'Pelvic Inflammatory Disease (PID)', 'Dysmenorrhea', 'Menorrhagia', 'Leucorrhea',
      // Eye & ENT
      'Cataract', 'Glaucoma', 'Conjunctivitis', 'Otitis Media', 'Tonsillitis', 'Pharyngitis'
    ];

    console.log('⬇️ Fetching 72,000+ ICD-10 Diagnoses from web...');
    const url = 'https://raw.githubusercontent.com/smog1210/2022-ICD-10-CM-JSON/main/icd10cm_codes_2022.json';
    const icd10Codes = await new Promise<any>((resolve, reject) => {
      https.get(url, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => resolve(JSON.parse(data)));
      }).on('error', reject);
    });

    const icd10Descriptions = Object.values(icd10Codes).map(String);
    // Combine static list with ICD-10, removing duplicates
    const uniqueNames = new Set([...staticDiagnoses, ...icd10Descriptions]);
    
    const formattedDiagnoses = Array.from(uniqueNames).map(name => ({
      name: name.trim()
    })).filter(d => d.name.length > 0);

    const chunks = chunkArray(formattedDiagnoses, 5000);
    
    for (let i = 0; i < chunks.length; i++) {
      await prisma.diagnoses.createMany({
        data: chunks[i],
        skipDuplicates: true,
      });
      console.log(`✅ Inserted chunk ${i + 1}/${chunks.length} for diagnoses...`);
    }
    console.log(`🎉 Diagnoses seeded successfully (Total: ${formattedDiagnoses.length} items).`);
  } catch (error) {
    console.error('❌ Error seeding diagnoses:', error);
  }
}

// ----------------------------------------------------
// 2.5 Seed Symptoms (Static Curated List)
// ----------------------------------------------------
async function seedSymptoms() {
  console.log('🗣️ Starting Symptoms Seeding...');
  
  try {
    await prisma.symptoms.deleteMany({});
    
    const staticSymptoms = [
      // General
      'Fever', 'High Grade Fever', 'Low Grade Fever', 'Fever with Chills', 'Body Ache', 'Weakness / Fatigue', 'Generalized Weakness', 'Lethargy', 'Weight Loss', 'Weight Gain', 'Loss of Appetite (Anorexia)',
      // Respiratory & ENT
      'Cough', 'Dry Cough', 'Productive Cough', 'Cough with Blood (Hemoptysis)', 'Cold', 'Runny Nose', 'Sneezing', 'Blocked Nose', 'Sore Throat', 'Shortness of Breath / Dyspnea', 'Breathing Difficulty', 'Earache', 'Discharge from Ear', 'Hearing Loss', 'Bleeding from Nose (Epistaxis)',
      // Head & Neuro
      'Headache', 'Severe Headache', 'One-sided Headache', 'Dizziness / Vertigo', 'Fainting (Syncope)', 'Sleep Disturbance', 'Insomnia', 'Anxiety', 'Restlessness', 'Tremor',
      // GI
      'Nausea', 'Vomiting', 'Blood in Vomit (Hematemesis)', 'Diarrhea', 'Loose Motion', 'Constipation', 'Blood in Stool', 'Black Stool (Melena)', 'Abdominal Pain', 'Upper Abdominal Pain', 'Lower Abdominal Pain', 'Burning Sensation in Stomach', 'Acidity / Heartburn', 'Bloating', 'Bleeding per Rectum',
      // Cardiovascular
      'Chest Pain', 'Heaviness in Chest', 'Palpitation',
      // Musculoskeletal
      'Joint Pain', 'Knee Pain', 'Shoulder Pain', 'Wrist Pain', 'Lower Back Pain', 'Neck Pain', 'Muscle Cramps', 'Muscle Weakness',
      // Urinary & Reproductive
      'Burning Sensation during Urination (Dysuria)', 'Frequent Urination', 'Blood in Urine (Hematuria)', 'Difficulty in Urination', 'Irregular Menstruation', 'Heavy Menstrual Bleeding', 'Painful Menstruation (Dysmenorrhea)', 'White Discharge (Leucorrhea)',
      // Skin & Others
      'Skin Rash', 'Itching (Pruritus)', 'Redness of Skin', 'Blisters', 'Hair Fall', 'Swelling of Legs (Edema)', 'Generalized Swelling', 'Swelling of Face', 'Eye Pain', 'Redness of Eye', 'Blurring of Vision', 'Watering of Eyes', 'Toothache', 'Oral Ulcer', 'Bleeding Gums'
    ].map(name => ({ name: name }));

    const chunks = chunkArray(staticSymptoms, 100);
    
    for (let i = 0; i < chunks.length; i++) {
      await prisma.symptoms.createMany({
        data: chunks[i],
        skipDuplicates: true,
      });
    }
    console.log('🎉 Symptoms seeded successfully.');
  } catch (error) {
    console.error('❌ Error seeding symptoms:', error);
  }
}

// ----------------------------------------------------
// 3. Seed Investigations (Static comprehensive list)
// ----------------------------------------------------
async function seedInvestigations() {
  console.log('🔬 Starting Investigations Seeding...');
  
  const staticInvestigations = [
    // Pathology - Hematology
    { name: 'CBC (Complete Blood Count)' },
    { name: 'Hemoglobin (Hb)' },
    { name: 'ESR' },
    { name: 'Blood Grouping & Rh Factor' },
    { name: 'Prothrombin Time (PT)' },
    { name: 'APTT' },
    { name: 'Platelet Count' },
    { name: 'Peripheral Blood Film (PBF)' },
    { name: 'Reticulocyte Count' },
    { name: 'Coagulation Profile' },
    { name: 'D-Dimer' },
    { name: 'Coombs Test (Direct & Indirect)' },

    // Pathology - Biochemistry
    { name: 'Fasting Blood Sugar (FBS)' },
    { name: 'Random Blood Sugar (RBS)' },
    { name: 'Blood Sugar 2 hrs ABF / PP' },
    { name: 'Oral Glucose Tolerance Test (OGTT)' },
    { name: 'HbA1c' },
    { name: 'Serum Creatinine' },
    { name: 'Blood Urea' },
    { name: 'Serum Uric Acid' },
    { name: 'Lipid Profile' },
    { name: 'Serum Cholesterol' },
    { name: 'Serum Triglycerides' },
    { name: 'SGPT (ALT)' },
    { name: 'SGOT (AST)' },
    { name: 'Serum Bilirubin' },
    { name: 'Alkaline Phosphatase' },
    { name: 'Serum Calcium' },
    { name: 'Serum Electrolytes' },
    { name: 'CPK' },
    { name: 'CK-MB' },
    { name: 'Troponin-I' },
    { name: 'Serum Amylase' },
    { name: 'Serum Lipase' },
    { name: 'Serum Vitamin D' },
    { name: 'Serum Vitamin B12' },
    { name: 'Serum Iron' },
    { name: 'TIBC' },
    { name: 'Serum Ferritin' },
    
    // Immunology / Serology / Endocrinology
    { name: 'TSH' },
    { name: 'FT3' },
    { name: 'FT4' },
    { name: 'FSH' },
    { name: 'LH' },
    { name: 'Prolactin' },
    { name: 'Testosterone' },
    { name: 'HBsAg' },
    { name: 'Anti-HCV' },
    { name: 'VDRL' },
    { name: 'Widal Test' },
    { name: 'Dengue NS1 Antigen' },
    { name: 'Dengue IgG/IgM' },
    { name: 'Chikungunya IgM' },
    { name: 'Malaria Parasite (MP)' },
    { name: 'CRP' },
    { name: 'RA Factor' },
    { name: 'Anti-CCP' },
    { name: 'Serum IgE' },
    
    // Microbiology & Clinical Pathology
    { name: 'Urine R/M/E' },
    { name: 'Urine Culture & Sensitivity (C/S)' },
    { name: 'Stool R/M/E' },
    { name: 'Stool Culture & Sensitivity (C/S)' },
    { name: 'Semen Analysis' },
    { name: 'Blood Culture & Sensitivity (C/S)' },
    { name: 'Sputum for AFB' },
    { name: 'Pus Culture & Sensitivity (C/S)' },
    
    // Radiology & Imaging
    { name: 'X-Ray Chest P/A View' },
    { name: 'X-Ray KUB' },
    { name: 'USG of Whole Abdomen' },
    { name: 'USG of Lower Abdomen' },
    { name: 'USG of Upper Abdomen' },
    { name: 'USG of KUB System' },
    { name: 'USG of Pregnancy Profile' },
    { name: 'USG of Thyroid' },
    { name: 'USG of Breast' },
    { name: 'CT Scan of Brain' },
    { name: 'CT Scan of Chest (HRCT)' },
    { name: 'CT Scan of Whole Abdomen' },
    { name: 'CT Scan of KUB' },
    { name: 'CT Scan of PNS' },
    { name: 'MRI of Brain' },
    { name: 'MRI of Cervical Spine' },
    { name: 'MRI of Lumbar Spine' },
    { name: 'MRI of Knee Joint' },
    { name: 'Doppler Study of Lower Limbs' },
    { name: 'Mammography' },
    
    // Other Speciality Tests
    { name: 'ECG' },
    { name: 'Echocardiogram' },
    { name: 'ETT (Exercise Tolerance Test)' },
    { name: 'Endoscopy of Upper GI Tract' },
    { name: 'Colonoscopy' },
    { name: 'EEG' },
    { name: 'EMG' },
    { name: 'NCV' }
  ];

  try {
    await prisma.investigations.deleteMany({});
    const chunks = chunkArray(staticInvestigations, 100);
    for (let i = 0; i < chunks.length; i++) {
      await prisma.investigations.createMany({
        data: chunks[i],
        skipDuplicates: true,
      });
    }
    console.log('🎉 Investigations seeded successfully.');
  } catch (error) {
    console.error('❌ Error seeding investigations:', error);
  }
}

// ----------------------------------------------------
// Main Execution
// ----------------------------------------------------
async function main() {
  console.log('🚀 Starting Master Data Bulk Seeding...');
  try {
    await seedInvestigations();
    await seedDiagnoses();
    await seedSymptoms();
    await seedMedicines();
    console.log('\\n✅ All seed operations completed!');
  } catch (err) {
    console.error('❌ Pipeline failed:', err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
