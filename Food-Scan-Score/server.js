// Food Scanner server with PostgreSQL database for custom products
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { GoogleGenAI } = require('@google/genai');

// Port configuration - must be 5000 for Replit
const PORT = 5000;

// PostgreSQL connection pool
const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

// Initialize Gemini AI for OCR (using Replit AI Integrations)
const ai = new GoogleGenAI({
    apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
    httpOptions: {
        apiVersion: "",
        baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
    },
});

// Initialize database table for products
async function initDatabase() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS products (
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
            )
        `);
        
        // Add columns if they don't exist (for existing databases)
        const columns = ['sugar_g', 'fat_g', 'saturated_fat_g', 'carbs_g', 'proteins_g', 'fiber_g', 'sodium_mg', 'potassium_mg', 'calcium_mg', 'iron_mg', 'calories'];
        for (const col of columns) {
            try {
                await pool.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS ${col} DECIMAL(10,2)`);
            } catch (e) {
                // Column might already exist
            }
        }
        
        console.log('✅ Database initialized');
    } catch (err) {
        console.error('Database init error:', err);
    }
}

// MIME types for serving different file types
const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon'
};

// Parse JSON body from request
function parseBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch (e) {
                reject(e);
            }
        });
        req.on('error', reject);
    });
}

// API: Get product from local database
async function getProductFromDB(barcode) {
    const result = await pool.query(
        'SELECT * FROM products WHERE barcode = $1',
        [barcode]
    );
    return result.rows[0] || null;
}

// API: Add product to local database with nutrition info
async function addProductToDB(barcode, productName, ingredientsText, nutrition = {}) {
    const result = await pool.query(
        `INSERT INTO products (barcode, product_name, ingredients_text, sugar_g, fat_g, saturated_fat_g, carbs_g, proteins_g, fiber_g, sodium_mg, potassium_mg, calcium_mg, iron_mg, calories) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) 
         ON CONFLICT (barcode) DO UPDATE 
         SET product_name = $2, ingredients_text = $3, sugar_g = $4, fat_g = $5, saturated_fat_g = $6, carbs_g = $7, proteins_g = $8, fiber_g = $9, sodium_mg = $10, potassium_mg = $11, calcium_mg = $12, iron_mg = $13, calories = $14
         RETURNING *`,
        [
            barcode, 
            productName, 
            ingredientsText,
            nutrition.sugar_g || null,
            nutrition.fat_g || null,
            nutrition.saturated_fat_g || null,
            nutrition.carbs_g || null,
            nutrition.proteins_g || null,
            nutrition.fiber_g || null,
            nutrition.sodium_mg || null,
            nutrition.potassium_mg || null,
            nutrition.calcium_mg || null,
            nutrition.iron_mg || null,
            nutrition.calories || null
        ]
    );
    return result.rows[0];
}

// API: Get all products from database
async function getAllProducts() {
    const result = await pool.query(
        'SELECT * FROM products ORDER BY created_at DESC'
    );
    return result.rows;
}

// OCR: Extract ingredients text from image using Gemini
async function extractIngredientsFromImage(base64Image, mimeType = "image/jpeg") {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                {
                    role: "user",
                    parts: [
                        {
                            text: "Extract ONLY the ingredients list from this food product image. Return just the ingredients text, nothing else. If you cannot find ingredients, return 'No ingredients found'."
                        },
                        {
                            inlineData: {
                                mimeType: mimeType,
                                data: base64Image
                            }
                        }
                    ]
                }
            ]
        });
        
        return response.text || "No ingredients found";
    } catch (err) {
        console.error("OCR Error:", err);
        throw new Error("Failed to extract ingredients from image");
    }
}

// Validate URL for security (prevent SSRF attacks)
function isValidExternalUrl(urlString) {
    try {
        const url = new URL(urlString);
        
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return false;
        }
        
        const hostname = url.hostname.toLowerCase();
        const blockedPatterns = [
            'localhost',
            '127.0.0.1',
            '0.0.0.0',
            '10.',
            '172.16.', '172.17.', '172.18.', '172.19.',
            '172.20.', '172.21.', '172.22.', '172.23.',
            '172.24.', '172.25.', '172.26.', '172.27.',
            '172.28.', '172.29.', '172.30.', '172.31.',
            '192.168.',
            '169.254.',
            'metadata.google',
            '::1'
        ];
        
        for (const pattern of blockedPatterns) {
            if (hostname.includes(pattern) || hostname.startsWith(pattern)) {
                return false;
            }
        }
        
        return true;
    } catch (e) {
        return false;
    }
}

// Scrape product info from URL
async function scrapeProductFromUrl(url) {
    try {
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        const html = await response.text();
        
        // Use Gemini to extract product info from HTML
        const aiResponse = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                {
                    role: "user",
                    parts: [
                        {
                            text: `Extract product information from this e-commerce HTML. Return a JSON object with these fields:
- product_name: the product name
- ingredients_text: the ingredients list (if available, otherwise empty string)

Return ONLY valid JSON, no explanation. Example: {"product_name": "Chips", "ingredients_text": "potatoes, salt, oil"}

HTML content (first 15000 chars):
${html.substring(0, 15000)}`
                        }
                    ]
                }
            ]
        });
        
        const text = aiResponse.text || "{}";
        // Extract JSON from response
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }
        return { product_name: "", ingredients_text: "" };
    } catch (err) {
        console.error("URL scrape error:", err);
        throw new Error("Failed to extract product info from URL");
    }
}

// Create HTTP server
const server = http.createServer(async (req, res) => {
    // Set CORS and cache headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    
    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }
    
    // API Routes
    if (req.url.startsWith('/api/')) {
        res.setHeader('Content-Type', 'application/json');
        
        // Parse URL for query parameters
        const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
        const pathname = parsedUrl.pathname;
        const params = parsedUrl.searchParams;
        
        // GET /api/product/:barcode - Get product from local DB
        if (req.method === 'GET' && req.url.startsWith('/api/product/')) {
            const barcode = req.url.split('/api/product/')[1];
            try {
                const product = await getProductFromDB(barcode);
                if (product) {
                    res.writeHead(200);
                    res.end(JSON.stringify({ status: 1, product }));
                } else {
                    res.writeHead(404);
                    res.end(JSON.stringify({ status: 0, message: 'Product not found in local database' }));
                }
            } catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }
        
        // POST /api/product - Add product to local DB
        if (req.method === 'POST' && req.url === '/api/product') {
            try {
                const body = await parseBody(req);
                const { barcode, product_name, ingredients_text, nutrition } = body;
                
                if (!barcode || !product_name) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'Barcode and product name are required' }));
                    return;
                }
                
                const product = await addProductToDB(barcode, product_name, ingredients_text || '', nutrition || {});
                res.writeHead(201);
                res.end(JSON.stringify({ status: 1, product }));
            } catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }
        
        // GET /api/products - Get all products
        if (req.method === 'GET' && req.url === '/api/products') {
            try {
                const products = await getAllProducts();
                res.writeHead(200);
                res.end(JSON.stringify({ products }));
            } catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }
        
        // POST /api/analyze-ingredients - Analyze ingredients with AI
        if (req.method === 'POST' && req.url === '/api/analyze-ingredients') {
            try {
                const body = await parseBody(req);
                const { ingredients } = body;
                
                if (!ingredients) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'Ingredients text is required' }));
                    return;
                }
                
                const model = ai.models.get("gemini-2.0-flash");
                const response = await model.generateContent({
                    contents: [{
                        role: "user",
                        parts: [{
                            text: `Analyze these food ingredients and explain each one in simple terms. For each ingredient, provide:
1. What it is (simple explanation)
2. Health impact (good, neutral, or concerning)
3. A health emoji (✅ for good, ⚠️ for neutral/moderate, ❌ for concerning)

Ingredients: ${ingredients}

Respond in this exact JSON format only, no other text:
[
  {"name": "ingredient name", "description": "what it is in simple terms", "health": "good/neutral/concerning", "emoji": "✅/⚠️/❌"},
  ...
]

Keep descriptions short (under 15 words). Focus on the main ingredients, skip water and common spices.`
                        }]
                    }]
                });
                
                let analysisText = response.text.trim();
                // Clean up markdown formatting if present
                analysisText = analysisText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
                
                const analysis = JSON.parse(analysisText);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 1, analysis }));
            } catch (err) {
                console.error('Ingredient analysis error:', err);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }
        
        // POST /api/ocr - Extract ingredients from image
        if (req.method === 'POST' && req.url === '/api/ocr') {
            try {
                const body = await parseBody(req);
                const { image } = body;
                
                if (!image) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'Image data is required' }));
                    return;
                }
                
                // Extract mime type from data URL
                let mimeType = 'image/jpeg';
                const mimeMatch = image.match(/^data:(image\/\w+);base64,/);
                if (mimeMatch) {
                    mimeType = mimeMatch[1];
                }
                
                // Remove data URL prefix if present
                const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
                const ingredients = await extractIngredientsFromImage(base64Data, mimeType);
                
                res.writeHead(200);
                res.end(JSON.stringify({ status: 1, ingredients }));
            } catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }
        
        // GET /api/search?q=query - Search products by name using Open Food Facts
        if (req.method === 'GET' && pathname === '/api/search') {
            const query = params.get('q');
            if (!query) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Missing search query' }));
                return;
            }
            
            try {
                // Search Open Food Facts API - get more results to filter for quality images
                const searchUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=30&fields=code,product_name,brands,image_front_url,image_url,quantity,nutriscore_grade`;
                
                const response = await fetch(searchUrl);
                const data = await response.json();
                
                if (data.products && data.products.length > 0) {
                    const results = data.products
                        .filter(p => {
                            // Only include products with high-quality front images
                            const hasGoodImage = p.image_front_url && 
                                !p.image_front_url.includes('placeholder') &&
                                p.image_front_url.includes('front');
                            return p.code && p.product_name && hasGoodImage;
                        })
                        .map(p => ({
                            barcode: p.code,
                            product_name: p.product_name,
                            brands: p.brands || '',
                            image_url: p.image_front_url,
                            quantity: p.quantity || '',
                            nutriscore_grade: p.nutriscore_grade || ''
                        }))
                        .slice(0, 15);
                    
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ products: results }));
                } else {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ products: [] }));
                }
            } catch (err) {
                console.error('Search error:', err);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Search failed' }));
            }
            return;
        }
        
        // POST /api/scrape-url - Extract product info from e-commerce URL
        if (req.method === 'POST' && req.url === '/api/scrape-url') {
            try {
                const body = await parseBody(req);
                const { url } = body;
                
                if (!url) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'URL is required' }));
                    return;
                }
                
                // Validate URL for security
                if (!isValidExternalUrl(url)) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 'Invalid URL. Please provide a valid public URL.' }));
                    return;
                }
                
                const productInfo = await scrapeProductFromUrl(url);
                res.writeHead(200);
                res.end(JSON.stringify({ status: 1, ...productInfo }));
            } catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }
        
        // Unknown API route
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'API route not found' }));
        return;
    }
    
    // Static file serving
    let filePath = req.url === '/' ? '/index.html' : req.url;
    const fullPath = path.join(__dirname, filePath);
    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'text/plain';
    
    fs.readFile(fullPath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 - File Not Found</h1>');
            } else {
                res.writeHead(500);
                res.end('Server Error');
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

// Initialize database and start server
initDatabase().then(() => {
    server.listen(PORT, '0.0.0.0', () => {
        console.log(`🍎 Food Scanner server running at http://0.0.0.0:${PORT}`);
    });
});
