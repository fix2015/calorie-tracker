# Usage Limits

This document tracks all rate limits and usage caps in the app. 

## AI Features

Daily caps live in `backend/src/utils/aiQuota.js` (`ai_usage` table, resets at 00:00 UTC). Everyone gets the Pro column until `AI_PAYWALL_ENABLED=true`.

| Feature | Free per day | Pro per day |
|---------|--------------|-------------|
| Photo scan (GPT-4o) | 1 | 10 |
| Voice input (Whisper + GPT-4o-mini) | not included | 180 seconds |
| Nutrition analysis (GPT-4o-mini) | 1 | 10, shared with meal ideas |
| Meal ideas (GPT-4o-mini) | not included | shares the 10 analyses |

Photo, voice, suggestion and meal-idea requests also have a burst limit of 20 per hour per user, per router.

## File Uploads

| Type | Max size | Formats |
|------|----------|---------|
| Meal photo | 10 MB | JPEG, PNG, WebP |
| Story video | 50 MB | MP4, MOV, WebM |
| Voice audio | 10 MB | WebM, OGG, MP4, MPEG, WAV, M4A |
| Avatar | 10 MB | JPEG, PNG, WebP |

## Auth

| Limit | Value |
|-------|-------|
| Access token expiry | 15 min (default) |
| Refresh token expiry | 7 days (default) |
