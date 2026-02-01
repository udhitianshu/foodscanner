# Food Scanner App

## Overview
A mobile-friendly web app for scanning packaged food barcodes and showing ingredient-based health scores. Built with vanilla HTML, CSS, and JavaScript with PostgreSQL database for custom products.

## Current State
- MVP complete and functional
- Home screen with large "Scan Food" button and manual barcode entry
- Camera-based barcode scanning using html5-qrcode library
- Integration with Open Food Facts public API
- **Custom product database** - add products not found in Open Food Facts
- **OCR feature** - take photo of ingredients to auto-extract text
- **URL import** - paste e-commerce link to fetch product info
- **Detailed nutrition display** - shows sugar, fat, carbs, protein, fiber, calories
- **Minerals display** - shows sodium, potassium, calcium, iron
- **Percentage health rating** - calculates overall health score from all nutritional factors
- Mobile-first responsive design

## Tech Stack
- **Frontend**: Vanilla HTML, CSS, JavaScript (no frameworks)
- **Barcode Scanner**: html5-qrcode library (CDN)
- **API**: Open Food Facts public API
- **AI/OCR**: Gemini AI (via Replit AI Integrations)
- **Server**: Node.js with PostgreSQL database
- **Database**: PostgreSQL for custom products

## Project Structure
```
/
├── index.html      # Main HTML with all screen layouts
├── style.css       # Mobile-first CSS with animations
├── script.js       # App logic, scanner, API calls
├── server.js       # Node.js server with API routes and database
├── package.json    # Node.js dependencies
├── .gitignore      # Git ignore file
└── replit.md       # This file
```

## Database Schema
```sql
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    barcode VARCHAR(50) UNIQUE NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    ingredients_text TEXT,
    sugar_g DECIMAL(10,2),
    fat_g DECIMAL(10,2),
    saturated_fat_g DECIMAL(10,2),
    carbs_g DECIMAL(10,2),
    proteins_g DECIMAL(10,2),
    fiber_g DECIMAL(10,2),
    sodium_mg DECIMAL(10,2),
    potassium_mg DECIMAL(10,2),
    calcium_mg DECIMAL(10,2),
    iron_mg DECIMAL(10,2),
    calories DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## API Routes
- `GET /api/product/:barcode` - Get product from local database
- `POST /api/product` - Add product to local database (supports nutrition data)
- `GET /api/products` - Get all products from database
- `POST /api/ocr` - Extract ingredients from photo using Gemini AI
- `POST /api/scrape-url` - Fetch product info from e-commerce URL

## Health Score Algorithm
The app calculates a percentage-based health score (0-100%) using:

**Penalties (reduce score):**
- Sugar: -20 points max (based on sugar content per 100g)
- Fat: -10 points max
- Saturated Fat: -15 points max
- Carbs: -10 points max (for excess carbs over 30g per 100g)
- Sodium: -10 points max
- Calories: -10 points max (for high-calorie foods over 300kcal per 100g)
- Bad ingredients: -5 to -15 points (palm oil, HFCS, artificial, hydrogenated)

**Bonuses (increase score):**
- Protein: +10 points max
- Fiber: +5 points max
- Potassium: +3 points max (beneficial mineral)
- Calcium: +3 points max (beneficial mineral)
- Iron: +4 points max (beneficial mineral)

**Rating Labels:**
- 70-100%: "Great Choice!" (green)
- 40-69%: "Moderate" (yellow)
- 0-39%: "Limit Intake" (red)

## Lookup Flow
1. Check local PostgreSQL database first
2. If not found, check Open Food Facts API
3. If still not found, offer to add product manually

## Add Product Options
1. **Photo OCR** - Take photo of ingredients label to auto-extract
2. **URL Import** - Paste e-commerce product link to fetch info
3. **Manual Entry** - Type barcode, name, and ingredients

## Running the App
- Server runs on port 5000
- Command: `node server.js`
- Requires DATABASE_URL environment variable
- Uses Replit AI Integrations for Gemini (no API key needed)

## Recent Changes
- 2026-01-26: Added Food Buddy chatbot
  - Floating "Food Buddy" button opens chat modal
  - Goal selection: weight loss, muscle gain, healthy skin, general health, curious
  - Rule-based Q&A with friendly, non-judgmental responses
  - Context-aware product analysis based on user's goal
  - Goal and chat state stored in localStorage
  - Quick reply buttons for common actions
  - Typing indicator animation
  - Educational disclaimer in footer
- 2026-01-26: Added optional BMI Calculator feature
  - Collapsible section on home screen
  - Height input with cm/feet-inches toggle
  - Weight input with kg/lbs toggle
  - Auto-calculates BMI on input change
  - Friendly, non-judgmental category labels
  - Data stored in localStorage (persists between sessions)
  - Reset button to clear all data
  - Includes medical disclaimer
- 2026-01-26: Add Product via Link + Reward Points feature
  - Quick "Paste link → Fetch → Confirm → Done" flow on error screen
  - Confirmation preview card before saving product
  - Reward points system: +10 for adding product, +5 bonus for OCR
  - Points stored in localStorage (no auth required)
  - Points display badge in top-right corner
  - Toast notification when points are earned
  - OCR fallback option if ingredients not found
  - Friendly community messaging ("Help the community", "Add once, help everyone")
- 2026-01-26: UI refresh - warmer, more premium design
  - Softer lavender-to-violet gradient background
  - Poppins font for modern, friendly typography
  - Glassmorphism card for manual barcode entry
  - Coral/peach accent color palette
  - Pill-shaped buttons with hover animations
  - Soft shadows and subtle inner glow on scan button
  - Friendly microcopy ("Just tap and let us check what's inside")
- 2026-01-26: Added detailed nutritional information display
  - Shows sugar, fat, carbs, protein, fiber, calories per 100g
  - Shows minerals: sodium, potassium, calcium, iron
  - Animated circular health percentage indicator
  - Weighted scoring algorithm for overall health rating
  - Database schema updated to store nutrition values and minerals
- 2026-01-24: Added OCR and URL import features
  - Photo capture to extract ingredients via Gemini AI
  - URL scraping to fetch product info from e-commerce sites
  - Security: URL validation to prevent SSRF attacks
  - Proper MIME type handling for different image formats
- 2026-01-24: Added custom product database
  - PostgreSQL integration for storing custom products
  - API routes for CRUD operations
  - "Add Product" form when product not found
  - Lookup checks local DB first, then Open Food Facts
- 2026-01-24: Initial MVP created
  - Home screen with scan button
  - Camera scanner integration
  - Open Food Facts API integration
  - Health score display
  - Error handling
  - Mobile-responsive design
  - Educational disclaimer

## User Preferences
- Gen-Z friendly UI with emojis
- Mobile-first design
- Manual barcode entry option
