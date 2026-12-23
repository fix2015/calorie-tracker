const { z } = require('zod');

// Stored lower-case, so Anna@x.com and anna@x.com are one account
const email = z.string().trim().toLowerCase().email();

const registerSchema = z.object({
  email,
  password: z.string().min(8),
  name: z.string().min(1).max(100),
  age: z.number().int().min(10).max(120).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  heightCm: z.number().min(50).max(300).optional(),
  weightKg: z.number().min(20).max(500).optional(),
  targetWeightKg: z.number().min(20).max(500).optional(),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']).optional(),
  goal: z.enum(['lose', 'maintain', 'gain']).optional(),
  acceptedTerms: z.boolean().optional(), // must be true; checked in the route for a clear error
});

const loginSchema = z.object({
  email,
  password: z.string().min(1),
});

const socialLoginSchema = z.object({
  provider: z.enum(['apple', 'google']),
  token: z.string().min(1).max(8192),
  name: z.string().trim().max(100).optional().nullable(),
  authorizationCode: z.string().max(2048).optional().nullable(),
  acceptedTerms: z.boolean().optional(), // required (true) only when this sign-in creates the account
});

const acceptTermsSchema = z.object({
  acceptedTerms: z.literal(true),
});

const forgotPasswordSchema = z.object({ email });

const resetPasswordSchema = z.object({
  token: z.string().min(1).max(200),
  password: z.string().min(8),
});

const setPasswordSchema = z.object({
  password: z.string().min(8),
  currentPassword: z.string().optional(),
});

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  age: z.number().int().min(10).max(120).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  heightCm: z.number().min(50).max(300).optional(),
  weightKg: z.number().min(20).max(500).optional(),
  targetWeightKg: z.number().min(20).max(500).optional(),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']).optional(),
  goal: z.enum(['lose', 'maintain', 'gain']).optional(),
  username: z.string().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/).optional().nullable(),
  bio: z.string().max(300).optional().nullable(),
  linkUrl: z.string().url().optional().nullable(),
  isPublic: z.boolean().optional(),
  followersOnly: z.boolean().optional(),
});

const commentSchema = z.object({
  text: z.string().min(1).max(500),
});

const manualMealSchema = z.object({
  name: z.string().min(1).max(200),
  calories: z.number().int().min(0).max(10000),
  proteinG: z.number().min(0).max(1000),
  carbsG: z.number().min(0).max(1000),
  fatG: z.number().min(0).max(1000),
  consumedAt: z.string().datetime().optional(),
});

module.exports = { registerSchema, loginSchema, socialLoginSchema,
  acceptTermsSchema, setPasswordSchema, forgotPasswordSchema, resetPasswordSchema, updateProfileSchema, manualMealSchema, commentSchema };
