// ============================================
// DOM ELEMENT REFERENCES
// ============================================

// Get references to all screen elements
const homeScreen = document.getElementById('home-screen');       // Home screen with scan button
const scannerScreen = document.getElementById('scanner-screen'); // Camera scanner screen
const resultScreen = document.getElementById('result-screen');   // Product result screen
const errorScreen = document.getElementById('error-screen');     // Error display screen
const addScreen = document.getElementById('add-screen');         // Add product screen
const confirmScreen = document.getElementById('confirm-screen'); // Confirmation screen

// Get references to buttons
const scanBtn = document.getElementById('scan-btn');             // Main scan button
const backBtn = document.getElementById('back-btn');             // Back from scanner
const scanAgainBtn = document.getElementById('scan-again-btn');  // Scan another from results
const errorBackBtn = document.getElementById('error-back-btn');  // Back from error screen
const addProductBtn = document.getElementById('add-product-btn'); // Add product from error screen
const addBackBtn = document.getElementById('add-back-btn');      // Back from add screen

// Scanner screen manual entry elements
const scannerBarcodeInput = document.getElementById('scanner-barcode-input');
const scannerLookupBtn = document.getElementById('scanner-lookup-btn');

// Get references to quick add elements (error screen)
const quickUrlInput = document.getElementById('quick-url-input');
const quickFetchBtn = document.getElementById('quick-fetch-btn');

// Get references to confirmation screen elements
const confirmBackBtn = document.getElementById('confirm-back-btn');
const confirmNameInput = document.getElementById('confirm-name');
const confirmIngredientsInput = document.getElementById('confirm-ingredients');
const confirmSourceEl = document.getElementById('confirm-source');
const confirmSaveBtn = document.getElementById('confirm-save-btn');
const ocrFallback = document.getElementById('ocr-fallback');
const confirmPhotoBtn = document.getElementById('confirm-photo-btn');
const confirmPhotoInput = document.getElementById('confirm-photo');
const confirmPhotoStatus = document.getElementById('confirm-photo-status');
const pointsEarnEl = document.getElementById('points-earn');

// Points display
const pointsCountEl = document.getElementById('points-count');

// Get references to result display elements
const productNameEl = document.getElementById('product-name');   // Product name display
const ingredientsListEl = document.getElementById('ingredients-list'); // Ingredients list
const errorMessageEl = document.getElementById('error-message'); // Error message text

// Get references to add product form elements
const addProductForm = document.getElementById('add-product-form');
const addBarcodeInput = document.getElementById('add-barcode');
const addNameInput = document.getElementById('add-name');
const addIngredientsInput = document.getElementById('add-ingredients');

// Scanner instance variable - will hold the Html5Qrcode object
let html5Qrcode = null;
// Flag to track if scanner is running
let isScanning = false;
// Store the last searched barcode for adding products
let lastSearchedBarcode = '';
// Store confirmation data for saving
let confirmData = { name: '', ingredients: '', source: 'manual', usedOCR: false };

// ============================================
// POINTS SYSTEM (localStorage)
// ============================================

/**
 * Gets current points from localStorage
 * @returns {number} Current points count
 */
function getPoints() {
    return parseInt(localStorage.getItem('foodScannerPoints') || '0', 10);
}

/**
 * Saves points to localStorage
 * @param {number} points - Points to save
 */
function savePoints(points) {
    localStorage.setItem('foodScannerPoints', points.toString());
    updatePointsDisplay();
}

/**
 * Adds points and shows toast notification
 * @param {number} amount - Points to add
 * @param {string} reason - Reason for points (for toast message)
 */
function awardPoints(amount, reason = '') {
    const currentPoints = getPoints();
    const newPoints = currentPoints + amount;
    savePoints(newPoints);
    
    // Show toast notification
    showPointsToast(amount, reason);
}

/**
 * Updates the points display in the UI
 */
function updatePointsDisplay() {
    const points = getPoints();
    if (pointsCountEl) {
        pointsCountEl.textContent = points;
    }
}

/**
 * Shows a toast notification for earned points
 * @param {number} amount - Points earned
 * @param {string} reason - Why points were earned
 */
function showPointsToast(amount, reason) {
    const toast = document.createElement('div');
    toast.className = 'points-toast';
    toast.innerHTML = `🎉 +${amount} points!<br><small>${reason}</small>`;
    document.body.appendChild(toast);
    
    // Remove toast after animation
    setTimeout(() => {
        toast.remove();
    }, 2600);
}

// ============================================
// SCREEN NAVIGATION FUNCTIONS
// ============================================

/**
 * Shows a specific screen and hides all others
 * @param {HTMLElement} screen - The screen element to show
 */
function showScreen(screen) {
    // Remove 'active' class from all screens to hide them
    homeScreen.classList.remove('active');
    scannerScreen.classList.remove('active');
    resultScreen.classList.remove('active');
    errorScreen.classList.remove('active');
    addScreen.classList.remove('active');
    confirmScreen.classList.remove('active');
    
    // Add 'active' class to the target screen to show it
    screen.classList.add('active');
}

// ============================================
// BARCODE SCANNER FUNCTIONS
// ============================================

/**
 * Initializes and starts the barcode scanner
 * Uses html5-qrcode library for camera access and barcode detection
 */
async function startScanner() {
    // Show the scanner screen
    showScreen(scannerScreen);
    
    // Update status to show we're starting
    document.getElementById('scanning-status').textContent = 'Starting camera... 📷';
    
    try {
        // Create new scanner instance
        html5Qrcode = new Html5Qrcode("reader");
        
        // Configuration for scanning - larger scan area for better detection
        const config = {
            fps: 15,           // Higher FPS for faster detection
            qrbox: { width: 280, height: 180 },  // Larger scanning area
            aspectRatio: 1.5,  // Wider aspect ratio for barcodes
            disableFlip: false // Allow flipped barcodes
        };
        
        // Supported barcode formats for food products - comprehensive list
        const formats = [
            Html5QrcodeSupportedFormats.EAN_13,    // European Article Number (most common)
            Html5QrcodeSupportedFormats.EAN_8,     // Short EAN
            Html5QrcodeSupportedFormats.UPC_A,     // Universal Product Code (US)
            Html5QrcodeSupportedFormats.UPC_E,     // Short UPC
            Html5QrcodeSupportedFormats.CODE_128,  // General purpose
            Html5QrcodeSupportedFormats.CODE_39,   // Alphanumeric
            Html5QrcodeSupportedFormats.ITF,       // Interleaved 2 of 5
            Html5QrcodeSupportedFormats.CODABAR    // Libraries, blood banks
        ];
        
        // Try to start camera with back camera preference
        await html5Qrcode.start(
            { facingMode: "environment" },  // Back camera
            { ...config, formatsToSupport: formats },
            onScanSuccess,
            onScanFailure
        );
        
        isScanning = true;
        document.getElementById('scanning-status').innerHTML = `
            <p>Looking for barcode... 🔍</p>
            <p style="font-size: 0.85rem; margin-top: 8px; opacity: 0.8;">Hold steady & ensure good lighting</p>
        `;
        
    } catch (err) {
        console.error("Camera error:", err);
        
        // Show manual entry option if camera fails
        document.getElementById('scanning-status').innerHTML = `
            <p style="color: #ffcccc;">Camera not available 😕</p>
            <p style="margin-top: 10px; font-size: 0.9rem;">Open this app in a new browser tab for camera access, or enter barcode manually:</p>
            <div style="margin-top: 15px;">
                <input type="text" id="manual-barcode" placeholder="Enter barcode number" 
                    style="padding: 12px; font-size: 1rem; border-radius: 8px; border: none; width: 200px; text-align: center;">
                <button id="manual-submit" 
                    style="padding: 12px 20px; font-size: 1rem; border-radius: 8px; border: none; background: white; color: #667eea; cursor: pointer; margin-left: 10px; font-weight: bold;">
                    Look Up
                </button>
            </div>
        `;
        
        // Add event listener for manual entry
        setTimeout(() => {
            const manualSubmit = document.getElementById('manual-submit');
            const manualInput = document.getElementById('manual-barcode');
            
            if (manualSubmit && manualInput) {
                manualSubmit.addEventListener('click', () => {
                    const barcode = manualInput.value.trim();
                    if (barcode) {
                        lookupProduct(barcode);
                    }
                });
                
                // Also allow Enter key
                manualInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') {
                        const barcode = manualInput.value.trim();
                        if (barcode) {
                            lookupProduct(barcode);
                        }
                    }
                });
            }
        }, 100);
    }
}

/**
 * Stops and cleans up the barcode scanner
 * Important to call this when leaving scanner screen to free camera
 */
async function stopScanner() {
    // Check if scanner exists and is scanning
    if (html5Qrcode && isScanning) {
        try {
            // Stop method stops camera
            await html5Qrcode.stop();
            isScanning = false;
        } catch (error) {
            // Log error but don't crash if stopping fails
            console.log("Error stopping scanner:", error);
        }
    }
    // Reset scanner instance
    html5Qrcode = null;
    isScanning = false;
    
    // Clear the reader div
    const reader = document.getElementById('reader');
    if (reader) {
        reader.innerHTML = '';
    }
}

/**
 * Callback function when a barcode is successfully scanned
 * @param {string} decodedText - The barcode number that was scanned
 * @param {object} decodedResult - Additional scan result data
 */
function onScanSuccess(decodedText, decodedResult) {
    // Log successful scan for debugging
    console.log("Barcode scanned:", decodedText);
    
    // Stop the scanner to free camera
    stopScanner();
    
    // Look up the product using the scanned barcode
    lookupProduct(decodedText);
}

/**
 * Callback function when scanning fails or no barcode detected
 * This is called frequently while camera is looking for barcodes
 * @param {string} error - Error message from scanner
 */
function onScanFailure(error) {
    // We don't need to log every frame that doesn't find a barcode
    // This would spam the console, so we silently ignore these
}

// ============================================
// API FUNCTIONS
// ============================================

/**
 * Shows a loading overlay while fetching data
 */
function showLoading() {
    // Create loading overlay element
    const overlay = document.createElement('div');
    overlay.className = 'loading-overlay';
    overlay.id = 'loading-overlay';
    
    // Add spinner and text
    overlay.innerHTML = `
        <div class="spinner"></div>
        <p class="loading-text">Looking up product... 🔍</p>
    `;
    
    // Add to page
    document.body.appendChild(overlay);
}

/**
 * Hides the loading overlay
 */
function hideLoading() {
    // Find and remove the loading overlay
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
        overlay.remove();
    }
}

/**
 * Fetches product data - first checks local database, then Open Food Facts
 * @param {string} barcode - The product barcode to look up
 */
async function lookupProduct(barcode) {
    // Store the barcode for potential adding later
    lastSearchedBarcode = barcode;
    
    // Show loading indicator
    showLoading();
    
    try {
        // STEP 1: Check local database first
        const localResponse = await fetch(`/api/product/${barcode}`);
        const localData = await localResponse.json();
        
        if (localData.status === 1 && localData.product) {
            // Found in local database
            hideLoading();
            displayResult({
                product_name: localData.product.product_name,
                ingredients_text: localData.product.ingredients_text
            });
            return;
        }
    } catch (err) {
        // Local DB error - continue to Open Food Facts
        console.log("Local DB check failed, trying Open Food Facts...");
    }
    
    // STEP 2: Check Open Food Facts API
    const apiUrl = `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`;
    
    try {
        // Make the API request
        const response = await fetch(apiUrl);
        
        // Parse the JSON response
        const data = await response.json();
        
        // Hide loading indicator
        hideLoading();
        
        // Check if product was found (status 1 means found)
        if (data.status === 1 && data.product) {
            // Product found - display the results
            displayResult(data.product);
        } else {
            // Product not in database
            showError("Product not found. Add it to your local database! 📝", barcode);
        }
    } catch (error) {
        // Hide loading on error
        hideLoading();
        
        // Log error for debugging
        console.error("API Error:", error);
        
        // Show user-friendly error message
        showError("Couldn't connect to the server. Check your internet connection! 📶", barcode);
    }
}

/**
 * Adds a product to the local database
 * @param {string} barcode - Product barcode
 * @param {string} productName - Product name
 * @param {string} ingredientsText - Ingredients list
 */
async function addProduct(barcode, productName, ingredientsText) {
    showLoading();
    
    try {
        const response = await fetch('/api/product', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                barcode: barcode,
                product_name: productName,
                ingredients_text: ingredientsText
            })
        });
        
        const data = await response.json();
        hideLoading();
        
        if (data.status === 1) {
            // Product added successfully - show it
            displayResult({
                product_name: data.product.product_name,
                ingredients_text: data.product.ingredients_text
            });
        } else {
            alert('Error adding product. Please try again.');
        }
    } catch (error) {
        hideLoading();
        console.error("Add product error:", error);
        alert('Error adding product. Please try again.');
    }
}

// ============================================
// HEALTH SCORE CALCULATION
// ============================================

/**
 * Calculates health percentage based on nutritional values
 * Uses a weighted scoring system considering all nutrients
 * 
 * @param {object} nutrition - Object with nutritional values
 * @param {string} ingredients - The ingredients text
 * @returns {object} Object with percentage score and rating info
 */
function calculateHealthPercentage(nutrition, ingredients = '') {
    let score = 100;
    let hasData = false;
    
    // Per 100g daily value references (approximate)
    const limits = {
        sugar: { max: 25, weight: 20 },      // High sugar is bad
        fat: { max: 65, weight: 10 },        // Moderate fat consideration
        saturatedFat: { max: 20, weight: 15 }, // Saturated fat is worse
        carbs: { max: 60, weight: 10 },      // High carbs penalty (excess carbs)
        sodium: { max: 2300, weight: 10 },   // High sodium is bad
        calories: { max: 500, weight: 10 },  // High calories consideration
    };
    
    // Bonuses for good nutrients (including beneficial minerals)
    const bonuses = {
        protein: { ideal: 50, weight: 10 },    // Protein is good
        fiber: { ideal: 25, weight: 5 },       // Fiber is good
        potassium: { ideal: 3500, weight: 3 }, // Potassium is beneficial
        calcium: { ideal: 1000, weight: 3 },   // Calcium is beneficial
        iron: { ideal: 18, weight: 4 },        // Iron is beneficial
    };
    
    // Deduct points for bad nutrients
    if (nutrition.sugar_g !== null && nutrition.sugar_g !== undefined) {
        hasData = true;
        const sugarPenalty = Math.min(limits.sugar.weight, (nutrition.sugar_g / limits.sugar.max) * limits.sugar.weight);
        score -= sugarPenalty;
    }
    
    if (nutrition.fat_g !== null && nutrition.fat_g !== undefined) {
        hasData = true;
        const fatPenalty = Math.min(limits.fat.weight, (nutrition.fat_g / limits.fat.max) * limits.fat.weight);
        score -= fatPenalty;
    }
    
    // Carbs penalty (only for excess carbs over 30g per 100g)
    if (nutrition.carbs_g !== null && nutrition.carbs_g !== undefined) {
        hasData = true;
        const carbThreshold = 30;
        if (nutrition.carbs_g > carbThreshold) {
            const carbPenalty = Math.min(limits.carbs.weight, ((nutrition.carbs_g - carbThreshold) / limits.carbs.max) * limits.carbs.weight);
            score -= carbPenalty;
        }
    }
    
    if (nutrition.saturated_fat_g !== null && nutrition.saturated_fat_g !== undefined) {
        hasData = true;
        const satFatPenalty = Math.min(limits.saturatedFat.weight, (nutrition.saturated_fat_g / limits.saturatedFat.max) * limits.saturatedFat.weight);
        score -= satFatPenalty;
    }
    
    if (nutrition.sodium_mg !== null && nutrition.sodium_mg !== undefined) {
        hasData = true;
        const sodiumPenalty = Math.min(limits.sodium.weight, (nutrition.sodium_mg / limits.sodium.max) * limits.sodium.weight);
        score -= sodiumPenalty;
    }
    
    // Apply calories penalty (per 100g basis - high calorie foods get penalized)
    if (nutrition.calories !== null && nutrition.calories !== undefined) {
        hasData = true;
        // Per 100g: if calories > 300, start penalizing (reference: 100g of food shouldn't exceed ~300-400 kcal)
        const calorieThreshold = 300;
        if (nutrition.calories > calorieThreshold) {
            const caloriePenalty = Math.min(limits.calories.weight, ((nutrition.calories - calorieThreshold) / 200) * limits.calories.weight);
            score -= caloriePenalty;
        }
    }
    
    // Add bonus for protein
    if (nutrition.proteins_g !== null && nutrition.proteins_g !== undefined && nutrition.proteins_g > 0) {
        hasData = true;
        const proteinBonus = Math.min(bonuses.protein.weight, (nutrition.proteins_g / bonuses.protein.ideal) * bonuses.protein.weight);
        score += proteinBonus;
    }
    
    // Add bonus for fiber
    if (nutrition.fiber_g !== null && nutrition.fiber_g !== undefined && nutrition.fiber_g > 0) {
        hasData = true;
        const fiberBonus = Math.min(bonuses.fiber.weight, (nutrition.fiber_g / bonuses.fiber.ideal) * bonuses.fiber.weight);
        score += fiberBonus;
    }
    
    // Add bonuses for beneficial minerals
    if (nutrition.potassium_mg !== null && nutrition.potassium_mg !== undefined && nutrition.potassium_mg > 0) {
        hasData = true;
        const potassiumBonus = Math.min(bonuses.potassium.weight, (nutrition.potassium_mg / bonuses.potassium.ideal) * bonuses.potassium.weight);
        score += potassiumBonus;
    }
    
    if (nutrition.calcium_mg !== null && nutrition.calcium_mg !== undefined && nutrition.calcium_mg > 0) {
        hasData = true;
        const calciumBonus = Math.min(bonuses.calcium.weight, (nutrition.calcium_mg / bonuses.calcium.ideal) * bonuses.calcium.weight);
        score += calciumBonus;
    }
    
    if (nutrition.iron_mg !== null && nutrition.iron_mg !== undefined && nutrition.iron_mg > 0) {
        hasData = true;
        const ironBonus = Math.min(bonuses.iron.weight, (nutrition.iron_mg / bonuses.iron.ideal) * bonuses.iron.weight);
        score += ironBonus;
    }
    
    // Ingredient-based penalties (fallback if no nutrition data)
    const ingredientsLower = (ingredients || '').toLowerCase();
    if (ingredientsLower.includes('high fructose corn syrup')) score -= 15;
    if (ingredientsLower.includes('palm oil')) score -= 10;
    if (ingredientsLower.includes('artificial')) score -= 5;
    if (ingredientsLower.includes('hydrogenated')) score -= 10;
    
    // Clamp score between 0 and 100
    score = Math.max(0, Math.min(100, Math.round(score)));
    
    // Determine rating
    let rating, cssClass;
    if (score >= 70) {
        rating = 'Great Choice!';
        cssClass = 'score-high';
    } else if (score >= 40) {
        rating = 'Moderate';
        cssClass = 'score-medium';
    } else {
        rating = 'Limit Intake';
        cssClass = 'score-low';
    }
    
    return {
        percentage: score,
        rating: rating,
        cssClass: cssClass,
        hasNutritionData: hasData
    };
}

// ============================================
// DISPLAY FUNCTIONS
// ============================================

/**
 * Displays the product result on the result screen
 * @param {object} product - Product data from API
 */
function displayResult(product) {
    // Get product name, use fallback if not available
    const productName = product.product_name || 'Unknown Product';
    
    // Get ingredients text, use fallback if not available
    const ingredients = product.ingredients_text || 'Ingredients not available';
    
    // Display product image
    const productImageEl = document.getElementById('product-image');
    const imageUrl = product.image_url || product.image_small_url || product.image_front_url || product.image_front_small_url;
    if (imageUrl) {
        productImageEl.innerHTML = `<img src="${imageUrl}" alt="${productName}" onerror="this.parentElement.innerHTML='<div class=\\'no-image-large\\'>📦</div>'">`;
    } else {
        productImageEl.innerHTML = '<div class="no-image-large">📦</div>';
    }
    
    // Display product name
    productNameEl.textContent = productName;
    
    // Display ingredients
    ingredientsListEl.textContent = ingredients;
    
    // Extract nutrition data (from Open Food Facts or local DB)
    const nutrition = {
        sugar_g: product.nutriments?.sugars_100g ?? product.sugar_g ?? null,
        fat_g: product.nutriments?.fat_100g ?? product.fat_g ?? null,
        saturated_fat_g: product.nutriments?.['saturated-fat_100g'] ?? product.saturated_fat_g ?? null,
        carbs_g: product.nutriments?.carbohydrates_100g ?? product.carbs_g ?? null,
        proteins_g: product.nutriments?.proteins_100g ?? product.proteins_g ?? null,
        fiber_g: product.nutriments?.fiber_100g ?? product.fiber_g ?? null,
        sodium_mg: product.nutriments?.sodium_100g ? product.nutriments.sodium_100g * 1000 : product.sodium_mg ?? null,
        potassium_mg: product.nutriments?.potassium_100g ? product.nutriments.potassium_100g * 1000 : product.potassium_mg ?? null,
        calcium_mg: product.nutriments?.calcium_100g ? product.nutriments.calcium_100g * 1000 : product.calcium_mg ?? null,
        iron_mg: product.nutriments?.iron_100g ? product.nutriments.iron_100g * 1000 : product.iron_mg ?? null,
        calories: product.nutriments?.['energy-kcal_100g'] ?? product.calories ?? null
    };
    
    // Display nutrition values
    displayNutrition(nutrition);
    
    // Calculate and display health percentage
    const healthResult = calculateHealthPercentage(nutrition, ingredients);
    displayHealthPercentage(healthResult);
    
    // Reset ingredients analysis
    const analysisDiv = document.getElementById('ingredients-analysis');
    analysisDiv.innerHTML = '';
    analysisDiv.style.display = 'none';
    document.getElementById('analyze-ingredients-btn').style.display = 'block';
    
    // Store current ingredients for analysis
    window.currentIngredients = ingredients;
    
    // Show the result screen
    showScreen(resultScreen);
}

// Analyze ingredients button handler
document.getElementById('analyze-ingredients-btn').addEventListener('click', async () => {
    const btn = document.getElementById('analyze-ingredients-btn');
    const analysisDiv = document.getElementById('ingredients-analysis');
    
    if (!window.currentIngredients || window.currentIngredients === 'Ingredients not available') {
        analysisDiv.innerHTML = '<p class="analysis-error">No ingredients available to analyze.</p>';
        analysisDiv.style.display = 'block';
        return;
    }
    
    btn.textContent = '🔬 Analyzing...';
    btn.disabled = true;
    
    try {
        const response = await fetch('/api/analyze-ingredients', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ingredients: window.currentIngredients })
        });
        
        const data = await response.json();
        
        if (data.status === 1 && data.analysis) {
            analysisDiv.innerHTML = data.analysis.map(item => `
                <div class="ingredient-card health-${item.health}">
                    <div class="ingredient-header">
                        <span class="ingredient-emoji">${item.emoji}</span>
                        <span class="ingredient-name">${item.name}</span>
                    </div>
                    <p class="ingredient-desc">${item.description}</p>
                </div>
            `).join('');
            analysisDiv.style.display = 'block';
            btn.style.display = 'none';
        } else {
            analysisDiv.innerHTML = '<p class="analysis-error">Could not analyze ingredients. Try again later.</p>';
            analysisDiv.style.display = 'block';
        }
    } catch (err) {
        console.error('Analysis error:', err);
        analysisDiv.innerHTML = '<p class="analysis-error">Could not analyze ingredients. Try again later.</p>';
        analysisDiv.style.display = 'block';
    }
    
    btn.textContent = '🔬 Explain Ingredients';
    btn.disabled = false;
});

/**
 * Displays nutrition values in the grid
 * @param {object} nutrition - Nutrition data object
 */
function displayNutrition(nutrition) {
    const formatValue = (val, unit) => {
        if (val === null || val === undefined) return '--';
        return `${parseFloat(val).toFixed(1)}${unit}`;
    };
    
    document.getElementById('nut-calories').textContent = formatValue(nutrition.calories, '');
    document.getElementById('nut-sugar').textContent = formatValue(nutrition.sugar_g, 'g');
    document.getElementById('nut-fat').textContent = formatValue(nutrition.fat_g, 'g');
    document.getElementById('nut-carbs').textContent = formatValue(nutrition.carbs_g, 'g');
    document.getElementById('nut-protein').textContent = formatValue(nutrition.proteins_g, 'g');
    document.getElementById('nut-fiber').textContent = formatValue(nutrition.fiber_g, 'g');
    
    // Minerals
    document.getElementById('nut-sodium').textContent = formatValue(nutrition.sodium_mg, 'mg');
    document.getElementById('nut-potassium').textContent = formatValue(nutrition.potassium_mg, 'mg');
    document.getElementById('nut-calcium').textContent = formatValue(nutrition.calcium_mg, 'mg');
    document.getElementById('nut-iron').textContent = formatValue(nutrition.iron_mg, 'mg');
}

/**
 * Displays the health percentage with animated ring
 * @param {object} healthResult - Result from calculateHealthPercentage
 */
function displayHealthPercentage(healthResult) {
    const percentageEl = document.getElementById('health-percentage');
    const ringEl = document.getElementById('health-ring');
    const progressEl = document.getElementById('health-ring-progress');
    const labelEl = document.getElementById('health-label');
    
    // Update percentage text with animation
    let currentPercent = 0;
    const targetPercent = healthResult.percentage;
    const animationDuration = 1000;
    const startTime = Date.now();
    
    function animatePercentage() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / animationDuration, 1);
        currentPercent = Math.round(progress * targetPercent);
        percentageEl.textContent = currentPercent;
        
        if (progress < 1) {
            requestAnimationFrame(animatePercentage);
        }
    }
    animatePercentage();
    
    // Update ring progress (circumference = 2 * PI * 45 = 283)
    const circumference = 283;
    const offset = circumference - (targetPercent / 100) * circumference;
    progressEl.style.strokeDashoffset = offset;
    
    // Update ring color class
    ringEl.classList.remove('score-low', 'score-medium', 'score-high');
    ringEl.classList.add(healthResult.cssClass);
    
    // Update label
    labelEl.textContent = healthResult.rating;
}

/**
 * Shows an error message on the error screen
 * @param {string} message - The error message to display
 * @param {string} barcode - The barcode that was searched (optional)
 */
function showError(message, barcode = '') {
    // Set the error message text
    errorMessageEl.textContent = message;
    
    // Store barcode for potential adding
    if (barcode) {
        lastSearchedBarcode = barcode;
    }
    
    // Show the error screen
    showScreen(errorScreen);
}

/**
 * Shows the add product screen with barcode pre-filled
 * @param {string} barcode - The barcode to pre-fill
 */
function showAddScreen(barcode) {
    // Pre-fill the barcode field
    addBarcodeInput.value = barcode || lastSearchedBarcode;
    
    // Clear other fields
    addNameInput.value = '';
    addIngredientsInput.value = '';
    
    // Reset OCR tracking flag to prevent stale bonus
    addScreenUsedOCR = false;
    
    // Clear photo status
    if (photoStatus) {
        photoStatus.textContent = '';
        photoStatus.className = 'status-msg';
    }
    
    // Show the add screen
    showScreen(addScreen);
}

// ============================================
// EVENT LISTENERS
// ============================================

// Main scan button - starts the camera scanner
scanBtn.addEventListener('click', () => {
    startScanner();
});

// Home screen manual barcode lookup
const homeBarcodeInput = document.getElementById('home-barcode-input');
const homeLookupBtn = document.getElementById('home-lookup-btn');

// Search mode toggle elements
const modeBarcodeBtn = document.getElementById('mode-barcode-btn');
const modeNameBtn = document.getElementById('mode-name-btn');
const barcodeSearchSection = document.getElementById('barcode-search-section');
const nameSearchSection = document.getElementById('name-search-section');
const homeNameInput = document.getElementById('home-name-input');
const homeSearchBtn = document.getElementById('home-search-btn');
const searchResultsDiv = document.getElementById('search-results');

// Search mode toggle handlers
modeBarcodeBtn.addEventListener('click', () => {
    modeBarcodeBtn.classList.add('active');
    modeNameBtn.classList.remove('active');
    barcodeSearchSection.style.display = 'block';
    nameSearchSection.style.display = 'none';
    searchResultsDiv.innerHTML = '';
});

modeNameBtn.addEventListener('click', () => {
    modeNameBtn.classList.add('active');
    modeBarcodeBtn.classList.remove('active');
    nameSearchSection.style.display = 'block';
    barcodeSearchSection.style.display = 'none';
});

homeLookupBtn.addEventListener('click', () => {
    const barcode = homeBarcodeInput.value.trim();
    if (barcode) {
        lookupProduct(barcode);
    }
});

// Product name search
async function searchProducts(query) {
    if (!query.trim()) return;
    
    searchResultsDiv.innerHTML = '<div class="search-loading">Searching... 🔍</div>';
    
    try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await response.json();
        
        if (data.products && data.products.length > 0) {
            searchResultsDiv.innerHTML = data.products.map(p => `
                <div class="search-result-item" data-barcode="${p.barcode}">
                    <div class="product-image">
                        <img src="${p.image_url}" alt="${p.product_name}" loading="lazy" onerror="this.parentElement.innerHTML='<div class=no-image>📦</div>'">
                    </div>
                    <div class="product-info">
                        <div class="product-title">${p.product_name}</div>
                        ${p.brands ? `<div class="product-brand">${p.brands}</div>` : ''}
                        ${p.quantity ? `<div class="product-quantity">${p.quantity}</div>` : ''}
                        ${p.nutriscore_grade ? `<div class="product-nutriscore nutriscore-${p.nutriscore_grade.toLowerCase()}">Nutri-Score ${p.nutriscore_grade.toUpperCase()}</div>` : ''}
                    </div>
                </div>
            `).join('');
            
            // Add click handlers to results
            document.querySelectorAll('.search-result-item').forEach(item => {
                item.addEventListener('click', () => {
                    const barcode = item.dataset.barcode;
                    if (barcode) {
                        lookupProduct(barcode);
                    }
                });
            });
        } else {
            searchResultsDiv.innerHTML = '<div class="search-no-results">No products found. Try a different search! 🤔</div>';
        }
    } catch (err) {
        console.error('Search error:', err);
        searchResultsDiv.innerHTML = '<div class="search-no-results">Search failed. Please try again.</div>';
    }
}

homeSearchBtn.addEventListener('click', () => {
    searchProducts(homeNameInput.value);
});

homeNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchProducts(homeNameInput.value);
    }
});

homeBarcodeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const barcode = homeBarcodeInput.value.trim();
        if (barcode) {
            lookupProduct(barcode);
        }
    }
});

// Scanner screen manual barcode entry
scannerLookupBtn.addEventListener('click', () => {
    const barcode = scannerBarcodeInput.value.trim();
    if (barcode) {
        // Stop the camera before looking up
        if (html5QrCode) {
            html5QrCode.stop().catch(() => {});
        }
        lookupProduct(barcode);
    }
});

scannerBarcodeInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const barcode = scannerBarcodeInput.value.trim();
        if (barcode) {
            if (html5QrCode) {
                html5QrCode.stop().catch(() => {});
            }
            lookupProduct(barcode);
        }
    }
});

// Back button on scanner screen - returns to home
backBtn.addEventListener('click', () => {
    // Stop camera first
    stopScanner();
    // Return to home screen
    showScreen(homeScreen);
});

// Scan again button on result screen - starts new scan
scanAgainBtn.addEventListener('click', () => {
    showScreen(homeScreen);
});

// Back button on error screen - returns to home
errorBackBtn.addEventListener('click', () => {
    showScreen(homeScreen);
});

// Add product button on error screen - shows add form
addProductBtn.addEventListener('click', () => {
    showAddScreen(lastSearchedBarcode);
});

// Back button on add screen - returns to home and resets OCR flag
addBackBtn.addEventListener('click', () => {
    addScreenUsedOCR = false;
    showScreen(homeScreen);
});

// Track if OCR was used on add screen
let addScreenUsedOCR = false;

// Add product form submission - with points system
addProductForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const barcode = addBarcodeInput.value.trim();
    const productName = addNameInput.value.trim();
    const ingredients = addIngredientsInput.value.trim();
    
    if (barcode && productName) {
        showLoading();
        
        try {
            const response = await fetch('/api/product', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    barcode: barcode,
                    product_name: productName,
                    ingredients_text: ingredients
                })
            });
            
            const data = await response.json();
            hideLoading();
            
            if (data.status === 1) {
                // Award points with OCR bonus if used
                let points = 10;
                let reason = 'Product added!';
                
                if (addScreenUsedOCR) {
                    points += 5;
                    reason = 'Product added with OCR!';
                }
                
                awardPoints(points, reason);
                
                // Reset OCR flag
                addScreenUsedOCR = false;
                
                // Show the product
                displayResult({
                    product_name: data.product.product_name,
                    ingredients_text: data.product.ingredients_text
                });
            } else {
                alert('Error adding product. Please try again.');
            }
        } catch (error) {
            hideLoading();
            console.error("Add product error:", error);
            alert('Error adding product. Please try again.');
        }
    }
});

// ============================================
// PHOTO OCR FEATURE
// ============================================

const photoBtn = document.getElementById('photo-btn');
const ingredientsPhoto = document.getElementById('ingredients-photo');
const photoStatus = document.getElementById('photo-status');

photoBtn.addEventListener('click', () => {
    ingredientsPhoto.click();
});

ingredientsPhoto.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    photoStatus.textContent = 'Reading ingredients... 🔍';
    photoStatus.className = 'status-msg loading';
    
    try {
        const base64 = await fileToBase64(file);
        
        const response = await fetch('/api/ocr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: base64 })
        });
        
        const data = await response.json();
        
        if (data.status === 1 && data.ingredients) {
            addIngredientsInput.value = data.ingredients;
            addScreenUsedOCR = true; // Track OCR usage for points bonus
            photoStatus.textContent = 'Ingredients extracted! ✅';
            photoStatus.className = 'status-msg success';
        } else {
            photoStatus.textContent = 'Could not read ingredients. Try again.';
            photoStatus.className = 'status-msg error';
        }
    } catch (err) {
        console.error('OCR error:', err);
        photoStatus.textContent = 'Error reading photo. Try again.';
        photoStatus.className = 'status-msg error';
    }
    
    ingredientsPhoto.value = '';
});

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// ============================================
// URL SCRAPING FEATURE
// ============================================

const fetchUrlBtn = document.getElementById('fetch-url-btn');
const productUrlInput = document.getElementById('product-url');
const urlStatus = document.getElementById('url-status');

fetchUrlBtn.addEventListener('click', async () => {
    const url = productUrlInput.value.trim();
    if (!url) {
        urlStatus.textContent = 'Please enter a URL';
        urlStatus.className = 'status-msg error';
        return;
    }
    
    urlStatus.textContent = 'Fetching product info... 🔍';
    urlStatus.className = 'status-msg loading';
    
    try {
        const response = await fetch('/api/scrape-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });
        
        const data = await response.json();
        
        if (data.status === 1) {
            if (data.product_name) {
                addNameInput.value = data.product_name;
            }
            if (data.ingredients_text) {
                addIngredientsInput.value = data.ingredients_text;
            }
            urlStatus.textContent = 'Product info loaded! ✅';
            urlStatus.className = 'status-msg success';
        } else {
            urlStatus.textContent = data.error || 'Could not fetch product info';
            urlStatus.className = 'status-msg error';
        }
    } catch (err) {
        console.error('URL scrape error:', err);
        urlStatus.textContent = 'Error fetching URL. Try again.';
        urlStatus.className = 'status-msg error';
    }
});

// ============================================
// QUICK ADD FROM LINK (ERROR SCREEN)
// ============================================

/**
 * Handles quick fetch from URL on error screen
 * Fetches product data and shows confirmation screen
 */
quickFetchBtn.addEventListener('click', async () => {
    const url = quickUrlInput.value.trim();
    if (!url) {
        alert('Please paste a product link first');
        return;
    }
    
    showLoading();
    
    try {
        const response = await fetch('/api/scrape-url', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });
        
        const data = await response.json();
        hideLoading();
        
        if (data.status === 1) {
            // Show confirmation screen with fetched data
            showConfirmationScreen({
                name: data.product_name || '',
                ingredients: data.ingredients_text || '',
                source: 'link',
                sourceUrl: url
            });
        } else {
            alert(data.error || 'Could not fetch product info. Try manual entry.');
        }
    } catch (err) {
        hideLoading();
        console.error('Quick fetch error:', err);
        alert('Error fetching URL. Try manual entry.');
    }
});

// ============================================
// CONFIRMATION SCREEN
// ============================================

/**
 * Shows the confirmation screen with prefilled data
 * @param {Object} data - Product data to confirm
 */
function showConfirmationScreen(data) {
    confirmData = {
        name: data.name || '',
        ingredients: data.ingredients || '',
        source: data.source || 'manual',
        sourceUrl: data.sourceUrl || '',
        usedOCR: false
    };
    
    // Fill in the form
    confirmNameInput.value = confirmData.name;
    confirmIngredientsInput.value = confirmData.ingredients;
    
    // Set source display
    if (confirmData.source === 'link') {
        confirmSourceEl.textContent = '🔗 Via product link';
    } else if (confirmData.source === 'ocr') {
        confirmSourceEl.textContent = '📸 Via photo OCR';
    } else {
        confirmSourceEl.textContent = '✏️ Manual entry';
    }
    
    // Show OCR fallback if no ingredients
    if (!confirmData.ingredients) {
        ocrFallback.style.display = 'block';
    } else {
        ocrFallback.style.display = 'none';
    }
    
    // Calculate and show points preview
    let pointsPreview = 10; // Base points for adding product
    if (confirmData.usedOCR) pointsPreview += 5;
    pointsEarnEl.textContent = `+${pointsPreview}`;
    
    showScreen(confirmScreen);
}

// Back button on confirmation screen
confirmBackBtn.addEventListener('click', () => {
    showScreen(errorScreen);
});

// OCR fallback on confirmation screen
confirmPhotoBtn.addEventListener('click', () => {
    confirmPhotoInput.click();
});

confirmPhotoInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    confirmPhotoStatus.textContent = 'Reading ingredients... 🔍';
    confirmPhotoStatus.className = 'status-msg loading';
    
    try {
        const base64 = await fileToBase64(file);
        
        const response = await fetch('/api/ocr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: base64 })
        });
        
        const data = await response.json();
        
        if (data.status === 1 && data.ingredients) {
            confirmIngredientsInput.value = data.ingredients;
            confirmData.usedOCR = true;
            ocrFallback.style.display = 'none';
            confirmPhotoStatus.textContent = 'Ingredients extracted! ✅';
            confirmPhotoStatus.className = 'status-msg success';
            
            // Update points preview (OCR bonus)
            pointsEarnEl.textContent = '+15';
        } else {
            confirmPhotoStatus.textContent = 'Could not read ingredients. Try again.';
            confirmPhotoStatus.className = 'status-msg error';
        }
    } catch (err) {
        console.error('OCR error:', err);
        confirmPhotoStatus.textContent = 'Error reading photo. Try again.';
        confirmPhotoStatus.className = 'status-msg error';
    }
    
    confirmPhotoInput.value = '';
});

// Save button on confirmation screen
confirmSaveBtn.addEventListener('click', async () => {
    const productName = confirmNameInput.value.trim();
    const ingredients = confirmIngredientsInput.value.trim();
    
    if (!productName) {
        alert('Please enter a product name');
        return;
    }
    
    if (!lastSearchedBarcode) {
        alert('No barcode found. Please scan again.');
        return;
    }
    
    showLoading();
    
    try {
        const response = await fetch('/api/product', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                barcode: lastSearchedBarcode,
                product_name: productName,
                ingredients_text: ingredients
            })
        });
        
        const data = await response.json();
        hideLoading();
        
        if (data.status === 1) {
            // Award points
            let points = 10;
            let reason = 'Product added!';
            
            if (confirmData.usedOCR) {
                points += 5;
                reason = 'Product added with OCR!';
            }
            
            awardPoints(points, reason);
            
            // Clear quick URL input
            quickUrlInput.value = '';
            
            // Show the product
            displayResult({
                product_name: data.product.product_name,
                ingredients_text: data.product.ingredients_text
            });
        } else {
            alert('Error adding product. Please try again.');
        }
    } catch (error) {
        hideLoading();
        console.error("Add product error:", error);
        alert('Error adding product. Please try again.');
    }
});

// ============================================
// BMI CALCULATOR FEATURE
// ============================================

// BMI DOM elements
const bmiToggle = document.getElementById('bmi-toggle');
const bmiContent = document.getElementById('bmi-content');
const bmiArrow = document.getElementById('bmi-arrow');
const bmiResult = document.getElementById('bmi-result');
const bmiValueEl = document.getElementById('bmi-value');
const bmiCategoryEl = document.getElementById('bmi-category');
const bmiResetBtn = document.getElementById('bmi-reset-btn');

// Gender buttons
const genderMaleBtn = document.getElementById('gender-male-btn');
const genderFemaleBtn = document.getElementById('gender-female-btn');
let selectedGender = null;

// Height inputs
const heightCmBtn = document.getElementById('height-cm-btn');
const heightFtBtn = document.getElementById('height-ft-btn');
const heightCmInputDiv = document.getElementById('height-cm-input');
const heightFtInputDiv = document.getElementById('height-ft-input');
const heightCmInput = document.getElementById('height-cm');
const heightFtInput = document.getElementById('height-ft');
const heightInInput = document.getElementById('height-in');

// Weight inputs
const weightKgBtn = document.getElementById('weight-kg-btn');
const weightLbsBtn = document.getElementById('weight-lbs-btn');
const weightKgInputDiv = document.getElementById('weight-kg-input');
const weightLbsInputDiv = document.getElementById('weight-lbs-input');
const weightKgInput = document.getElementById('weight-kg');
const weightLbsInput = document.getElementById('weight-lbs');

// Track current units
let heightUnit = 'cm';
let weightUnit = 'kg';
let isLoadingBMIData = false; // Flag to prevent double conversions during load

/**
 * Toggle BMI section open/closed
 */
bmiToggle.addEventListener('click', () => {
    // Toggle open class on content
    bmiContent.classList.toggle('open');
    bmiArrow.classList.toggle('open');
    
    // Load saved data when opening
    if (bmiContent.classList.contains('open')) {
        loadBMIData();
    }
});

/**
 * Height unit toggle - switch between cm and feet-inches
 */
heightCmBtn.addEventListener('click', () => {
    heightUnit = 'cm';
    heightCmBtn.classList.add('active');
    heightFtBtn.classList.remove('active');
    heightCmInputDiv.style.display = 'flex';
    heightFtInputDiv.style.display = 'none';
    
    // Only convert if not loading saved data
    if (!isLoadingBMIData && (heightFtInput.value || heightInInput.value)) {
        const feet = parseFloat(heightFtInput.value) || 0;
        const inches = parseFloat(heightInInput.value) || 0;
        const totalInches = (feet * 12) + inches;
        const cm = totalInches * 2.54;
        if (cm > 0) heightCmInput.value = Math.round(cm);
    }
    
    if (!isLoadingBMIData) calculateBMI();
});

heightFtBtn.addEventListener('click', () => {
    heightUnit = 'ft';
    heightFtBtn.classList.add('active');
    heightCmBtn.classList.remove('active');
    heightFtInputDiv.style.display = 'flex';
    heightCmInputDiv.style.display = 'none';
    
    // Only convert if not loading saved data
    if (!isLoadingBMIData && heightCmInput.value) {
        const cm = parseFloat(heightCmInput.value);
        const totalInches = cm / 2.54;
        const feet = Math.floor(totalInches / 12);
        const inches = Math.round(totalInches % 12);
        if (feet > 0) heightFtInput.value = feet;
        if (inches > 0) heightInInput.value = inches;
    }
    
    if (!isLoadingBMIData) calculateBMI();
});

/**
 * Weight unit toggle - switch between kg and lbs
 */
weightKgBtn.addEventListener('click', () => {
    weightUnit = 'kg';
    weightKgBtn.classList.add('active');
    weightLbsBtn.classList.remove('active');
    weightKgInputDiv.style.display = 'flex';
    weightLbsInputDiv.style.display = 'none';
    
    // Only convert if not loading saved data
    if (!isLoadingBMIData && weightLbsInput.value) {
        const lbs = parseFloat(weightLbsInput.value);
        const kg = lbs / 2.205;
        if (kg > 0) weightKgInput.value = Math.round(kg);
    }
    
    if (!isLoadingBMIData) calculateBMI();
});

weightLbsBtn.addEventListener('click', () => {
    weightUnit = 'lbs';
    weightLbsBtn.classList.add('active');
    weightKgBtn.classList.remove('active');
    weightLbsInputDiv.style.display = 'flex';
    weightKgInputDiv.style.display = 'none';
    
    // Only convert if not loading saved data
    if (!isLoadingBMIData && weightKgInput.value) {
        const kg = parseFloat(weightKgInput.value);
        const lbs = kg * 2.205;
        if (lbs > 0) weightLbsInput.value = Math.round(lbs);
    }
    
    if (!isLoadingBMIData) calculateBMI();
});

/**
 * Auto-calculate BMI when inputs change
 */
[heightCmInput, heightFtInput, heightInInput, weightKgInput, weightLbsInput].forEach(input => {
    input.addEventListener('input', () => {
        calculateBMI();
        saveBMIData();
    });
});

/**
 * Calculate BMI using standard formula: weight (kg) / (height in meters)^2
 */
function calculateBMI() {
    // Get height in cm
    let heightCm;
    if (heightUnit === 'cm') {
        heightCm = parseFloat(heightCmInput.value);
    } else {
        const feet = parseFloat(heightFtInput.value) || 0;
        const inches = parseFloat(heightInInput.value) || 0;
        heightCm = ((feet * 12) + inches) * 2.54;
    }
    
    // Get weight in kg
    let weightKg;
    if (weightUnit === 'kg') {
        weightKg = parseFloat(weightKgInput.value);
    } else {
        const lbs = parseFloat(weightLbsInput.value);
        weightKg = lbs / 2.205;
    }
    
    // Validate inputs - need both height and weight
    if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) {
        bmiResult.style.display = 'none';
        return;
    }
    
    // Convert height to meters
    const heightM = heightCm / 100;
    
    // Calculate BMI: weight (kg) / height (m)^2
    const bmi = weightKg / (heightM * heightM);
    
    // Round to 1 decimal place
    const bmiRounded = Math.round(bmi * 10) / 10;
    
    // Display result
    bmiValueEl.textContent = bmiRounded;
    
    // Determine category with friendly, non-judgmental labels
    let category, categoryClass;
    if (bmi < 18.5) {
        category = 'Needs nourishment 💛';
        categoryClass = 'needs-nourishment';
    } else if (bmi < 25) {
        category = 'Balanced ✨';
        categoryClass = 'balanced';
    } else if (bmi < 30) {
        category = 'Needs mindful choices 🍃';
        categoryClass = 'mindful';
    } else {
        category = 'Health-focused journey 💪';
        categoryClass = 'health-journey';
    }
    
    // Update category display
    bmiCategoryEl.textContent = category;
    bmiCategoryEl.className = 'bmi-category ' + categoryClass;
    
    // Show result
    bmiResult.style.display = 'block';
}

/**
 * Save BMI data to localStorage
 */
function saveBMIData() {
    const data = {
        gender: selectedGender,
        heightUnit: heightUnit,
        weightUnit: weightUnit,
        heightCm: heightCmInput.value,
        heightFt: heightFtInput.value,
        heightIn: heightInInput.value,
        weightKg: weightKgInput.value,
        weightLbs: weightLbsInput.value
    };
    localStorage.setItem('bmiData', JSON.stringify(data));
}

/**
 * Load BMI data from localStorage
 */
function loadBMIData() {
    const saved = localStorage.getItem('bmiData');
    if (!saved) return;
    
    try {
        const data = JSON.parse(saved);
        
        // Set loading flag to prevent conversions during restore
        isLoadingBMIData = true;
        
        // Restore gender
        if (data.gender) {
            selectedGender = data.gender;
            if (data.gender === 'male') {
                genderMaleBtn.classList.add('active');
                genderFemaleBtn.classList.remove('active');
            } else if (data.gender === 'female') {
                genderFemaleBtn.classList.add('active');
                genderMaleBtn.classList.remove('active');
            }
        }
        
        // Restore values first (before changing units)
        if (data.heightCm) heightCmInput.value = data.heightCm;
        if (data.heightFt) heightFtInput.value = data.heightFt;
        if (data.heightIn) heightInInput.value = data.heightIn;
        if (data.weightKg) weightKgInput.value = data.weightKg;
        if (data.weightLbs) weightLbsInput.value = data.weightLbs;
        
        // Restore height unit (triggers display change only, not conversion)
        if (data.heightUnit === 'ft') {
            heightFtBtn.click();
        }
        
        // Restore weight unit (triggers display change only, not conversion)
        if (data.weightUnit === 'lbs') {
            weightLbsBtn.click();
        }
        
        // Clear loading flag
        isLoadingBMIData = false;
        
        // Calculate BMI with restored values
        calculateBMI();
    } catch (e) {
        console.error('Error loading BMI data:', e);
        isLoadingBMIData = false;
    }
}

/**
 * Reset all BMI data
 */
bmiResetBtn.addEventListener('click', () => {
    // Clear all inputs
    heightCmInput.value = '';
    heightFtInput.value = '';
    heightInInput.value = '';
    weightKgInput.value = '';
    weightLbsInput.value = '';
    
    // Reset gender
    selectedGender = null;
    genderMaleBtn.classList.remove('active');
    genderFemaleBtn.classList.remove('active');
    
    // Reset to default units (cm/kg)
    heightUnit = 'cm';
    weightUnit = 'kg';
    heightCmBtn.classList.add('active');
    heightFtBtn.classList.remove('active');
    weightKgBtn.classList.add('active');
    weightLbsBtn.classList.remove('active');
    heightCmInputDiv.style.display = 'flex';
    heightFtInputDiv.style.display = 'none';
    weightKgInputDiv.style.display = 'flex';
    weightLbsInputDiv.style.display = 'none';
    
    // Hide result
    bmiResult.style.display = 'none';
    
    // Clear localStorage
    localStorage.removeItem('bmiData');
});

// Gender button handlers
genderMaleBtn.addEventListener('click', () => {
    selectedGender = 'male';
    genderMaleBtn.classList.add('active');
    genderFemaleBtn.classList.remove('active');
    saveBMIData();
});

genderFemaleBtn.addEventListener('click', () => {
    selectedGender = 'female';
    genderFemaleBtn.classList.add('active');
    genderMaleBtn.classList.remove('active');
    saveBMIData();
});

// ============================================
// FOOD BUDDY CHATBOT
// ============================================

// Chatbot DOM elements
const chatFab = document.getElementById('chat-fab');
const chatModal = document.getElementById('chat-modal');
const chatClose = document.getElementById('chat-close');
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');

// User's selected goal (stored in localStorage)
let userGoal = localStorage.getItem('foodBuddyGoal') || null;

// Track last scanned product for context
let lastScannedProduct = null;

// Goal options with friendly labels
const goalOptions = [
    { id: 'weight_loss', label: '🏃 Weight loss', emoji: '🏃' },
    { id: 'muscle_gain', label: '💪 Muscle gain', emoji: '💪' },
    { id: 'healthy_skin', label: '✨ Healthy skin', emoji: '✨' },
    { id: 'general_health', label: '🧠 General health', emoji: '🧠' },
    { id: 'curious', label: '🍎 Just curious', emoji: '🍎' }
];

/**
 * Open the chat modal
 */
function openChat() {
    chatModal.classList.add('open');
    chatFab.style.display = 'none';
    
    // If first time (no goal), show welcome
    if (!userGoal && chatMessages.children.length === 0) {
        showWelcomeFlow();
    } else if (chatMessages.children.length === 0) {
        // Returning user with goal set
        showReturningUserGreeting();
    }
    
    // Scroll to bottom
    scrollChatToBottom();
}

/**
 * Close the chat modal
 */
function closeChat() {
    chatModal.classList.remove('open');
    chatFab.style.display = 'flex';
}

/**
 * Add a message to the chat
 */
function addMessage(text, sender = 'bot', html = false) {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}`;
    
    if (html) {
        bubble.innerHTML = text;
    } else {
        bubble.textContent = text;
    }
    
    chatMessages.appendChild(bubble);
    scrollChatToBottom();
}

/**
 * Show typing indicator
 */
function showTyping() {
    const typing = document.createElement('div');
    typing.className = 'chat-bubble bot typing-indicator';
    typing.id = 'typing-indicator';
    typing.innerHTML = `
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
    `;
    chatMessages.appendChild(typing);
    scrollChatToBottom();
}

/**
 * Hide typing indicator
 */
function hideTyping() {
    const typing = document.getElementById('typing-indicator');
    if (typing) typing.remove();
}

/**
 * Scroll chat to bottom
 */
function scrollChatToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Welcome flow for first-time users
 */
function showWelcomeFlow() {
    addMessage("Hey there! 👋 I'm your Food Buddy!");
    
    setTimeout(() => {
        showTyping();
        setTimeout(() => {
            hideTyping();
            addMessage("I'm here to help you make better food choices - no judgment, just friendly tips! 🍎");
            
            setTimeout(() => {
                showTyping();
                setTimeout(() => {
                    hideTyping();
                    showGoalSelection();
                }, 800);
            }, 500);
        }, 1000);
    }, 500);
}

/**
 * Show goal selection buttons
 */
function showGoalSelection() {
    const goalHtml = `
        <div>What's your main goal right now?</div>
        <div class="goal-options">
            ${goalOptions.map(g => `
                <button class="goal-btn" data-goal="${g.id}">${g.label}</button>
            `).join('')}
        </div>
    `;
    addMessage(goalHtml, 'bot', true);
    
    // Add click handlers to goal buttons
    setTimeout(() => {
        document.querySelectorAll('.goal-btn').forEach(btn => {
            btn.addEventListener('click', () => selectGoal(btn.dataset.goal));
        });
    }, 100);
}

/**
 * Handle goal selection
 */
function selectGoal(goalId) {
    const goal = goalOptions.find(g => g.id === goalId);
    if (!goal) return;
    
    // Mark selected button
    document.querySelectorAll('.goal-btn').forEach(btn => {
        btn.classList.remove('selected');
        if (btn.dataset.goal === goalId) {
            btn.classList.add('selected');
        }
    });
    
    // Save goal
    userGoal = goalId;
    localStorage.setItem('foodBuddyGoal', goalId);
    
    // Show user's choice
    addMessage(goal.label, 'user');
    
    // Respond based on goal
    setTimeout(() => {
        showTyping();
        setTimeout(() => {
            hideTyping();
            showGoalResponse(goalId);
        }, 800);
    }, 300);
}

/**
 * Show response based on selected goal
 */
function showGoalResponse(goalId) {
    const responses = {
        weight_loss: "Great choice! 🏃 I'll help you find foods that keep you full without too many calories. Scan any food and I'll tell you if it fits your goal!",
        muscle_gain: "Let's build some strength! 💪 I'll focus on protein-rich options and help you spot the good stuff. Scan foods and ask me anything!",
        healthy_skin: "Glowing skin goals! ✨ I'll watch out for sugar and look for vitamins. Your skin will thank you!",
        general_health: "Balance is key! 🧠 I'll help you make mindful choices without overthinking. Let's keep it simple and healthy!",
        curious: "Love the curiosity! 🍎 I'm here whenever you want to know more about what you're eating. No pressure!"
    };
    
    addMessage(responses[goalId] || "Awesome! I'm here to help! 🌟");
    
    setTimeout(() => {
        showQuickReplies();
    }, 500);
}

/**
 * Greeting for returning users
 */
function showReturningUserGreeting() {
    const goalLabel = goalOptions.find(g => g.id === userGoal)?.emoji || '🍎';
    addMessage(`Welcome back! ${goalLabel} Ready to make some great food choices today?`);
    
    setTimeout(() => {
        showQuickReplies();
    }, 500);
}

/**
 * Show quick reply buttons
 */
function showQuickReplies() {
    const repliesHtml = `
        <div>What would you like to know?</div>
        <div class="quick-replies">
            <button class="quick-reply-btn" data-action="last_scan">About my last scan</button>
            <button class="quick-reply-btn" data-action="change_goal">Change my goal</button>
            <button class="quick-reply-btn" data-action="tips">Quick tips</button>
        </div>
    `;
    addMessage(repliesHtml, 'bot', true);
    
    // Add click handlers
    setTimeout(() => {
        document.querySelectorAll('.quick-reply-btn').forEach(btn => {
            btn.addEventListener('click', () => handleQuickReply(btn.dataset.action));
        });
    }, 100);
}

/**
 * Handle quick reply actions
 */
function handleQuickReply(action) {
    switch (action) {
        case 'last_scan':
            addMessage("About my last scan", 'user');
            setTimeout(() => {
                showTyping();
                setTimeout(() => {
                    hideTyping();
                    if (lastScannedProduct) {
                        analyzeProductForGoal(lastScannedProduct);
                    } else {
                        addMessage("I don't see any scanned products yet! 📱 Go scan something and come back - I'll give you the scoop!");
                    }
                }, 800);
            }, 300);
            break;
            
        case 'change_goal':
            addMessage("Change my goal", 'user');
            setTimeout(() => {
                showTyping();
                setTimeout(() => {
                    hideTyping();
                    addMessage("No problem! Goals can change, and that's totally okay 🌟");
                    setTimeout(() => showGoalSelection(), 500);
                }, 800);
            }, 300);
            break;
            
        case 'tips':
            addMessage("Quick tips", 'user');
            setTimeout(() => {
                showTyping();
                setTimeout(() => {
                    hideTyping();
                    showTipsForGoal();
                }, 800);
            }, 300);
            break;
    }
}

/**
 * Show tips based on user's goal
 */
function showTipsForGoal() {
    const tips = {
        weight_loss: "Here are some quick tips for you:\n\n• Look for high fiber foods - they keep you full longer 🌾\n• Watch out for hidden sugars in \"healthy\" snacks\n• Protein is your friend - it satisfies hunger\n• Don't skip meals - it backfires! 🍽️",
        muscle_gain: "Power tips for gains:\n\n• Aim for protein with every meal 💪\n• Don't fear carbs - they fuel your workouts\n• Post-workout snacks matter!\n• Eggs, chicken, fish, legumes are your besties 🥚",
        healthy_skin: "Glow-up tips:\n\n• Hydration is everything! Water, water, water 💧\n• Vitamin C foods = collagen boost (citrus, berries)\n• Cut back on sugar - it can cause breakouts\n• Omega-3s are skin superfoods (fish, walnuts) ✨",
        general_health: "Balance tips:\n\n• Eat the rainbow - variety is key 🌈\n• Whole foods > processed foods\n• Listen to your body's hunger cues\n• Everything in moderation - even healthy stuff!",
        curious: "Fun food facts:\n\n• Dark chocolate has antioxidants! 🍫\n• Bananas are technically berries\n• Honey never spoils - like, ever 🍯\n• Carrots weren't always orange!"
    };
    
    addMessage(tips[userGoal] || tips.curious);
}

/**
 * Show diet guidance based on user's goal
 */
function showDietGuidance() {
    const dietPlans = {
        weight_loss: "Here's a simple eating guide for your goal! 🏃\n\n🌅 Morning: Protein + fiber (eggs with veggies, oatmeal with berries)\n\n🌞 Midday: Lean protein + lots of veggies + small portion of complex carbs\n\n🌙 Evening: Light protein + vegetables (grilled fish/chicken with salad)\n\n🍎 Snacks: Fruits, nuts (small handful), yogurt\n\n💡 Key: Eat slowly, drink water before meals, and stop when 80% full!",
        muscle_gain: "Here's your muscle-building food guide! 💪\n\n🌅 Morning: High protein start (eggs, Greek yogurt, protein smoothie)\n\n🌞 Midday: Protein + complex carbs + veggies (chicken/fish, rice, greens)\n\n🌙 Evening: Protein + healthy fats (lean meat, fish, avocado)\n\n🍎 Snacks: Protein shake, nuts, boiled eggs, cottage cheese\n\n💡 Key: Eat every 3-4 hours, focus on protein with every meal!",
        healthy_skin: "Here's your glow-up food guide! ✨\n\n🌅 Morning: Vitamin C + antioxidants (berries, citrus, green tea)\n\n🌞 Midday: Colorful veggies + omega-3s (salad with salmon/walnuts)\n\n🌙 Evening: Light and clean (steamed veggies, grilled fish)\n\n🍎 Snacks: Fruits, seeds, dark chocolate (small piece!)\n\n💡 Key: Lots of water, avoid excess sugar, eat the rainbow!",
        general_health: "Here's a balanced eating guide! 🌈\n\n🌅 Morning: Whole grains + protein + fruit\n\n🌞 Midday: Half plate veggies, quarter protein, quarter whole grains\n\n🌙 Evening: Light and varied (don't eat too late!)\n\n🍎 Snacks: Fresh fruits, nuts, veggies with hummus\n\n💡 Key: Variety is everything! Listen to your hunger cues.",
        curious: "Here's a simple balanced eating approach! 🍎\n\n• Fill half your plate with veggies\n• Include protein with each meal\n• Choose whole grains over refined\n• Snack on fruits and nuts\n• Stay hydrated!\n\n💡 No strict rules - just make more good choices than not-so-good ones! 😊"
    };
    
    addMessage(dietPlans[userGoal] || dietPlans.curious);
    
    setTimeout(() => {
        addMessage("Remember: I'm your friendly guide, not a doctor! 🩺 For a personalized plan that's perfect for YOU, a registered dietitian is the best bet. But I'm always here for general tips! 💚");
    }, 1000);
}

/**
 * Show meal ideas based on meal type
 */
function showMealIdeas(query) {
    let mealType = '';
    if (query.includes('breakfast')) mealType = 'breakfast';
    else if (query.includes('lunch')) mealType = 'lunch';
    else if (query.includes('dinner')) mealType = 'dinner';
    else if (query.includes('snack')) mealType = 'snack';
    
    const mealIdeas = {
        breakfast: {
            weight_loss: "Breakfast ideas for you! 🌅\n\n• Scrambled eggs with spinach\n• Greek yogurt with berries\n• Oatmeal with a few nuts\n• Veggie omelette\n• Smoothie with protein",
            muscle_gain: "Fuel-up breakfast ideas! 🌅\n\n• 3-egg omelette with cheese\n• Greek yogurt with granola & banana\n• Protein pancakes\n• Eggs + toast + avocado\n• Protein smoothie with oats",
            healthy_skin: "Glow breakfast ideas! 🌅\n\n• Berry smoothie bowl\n• Avocado toast\n• Oatmeal with walnuts & berries\n• Green smoothie\n• Chia pudding with fruits",
            default: "Healthy breakfast ideas! 🌅\n\n• Eggs any style\n• Oatmeal with fruits\n• Yogurt with granola\n• Whole grain toast with nut butter\n• Fresh fruit smoothie"
        },
        lunch: {
            weight_loss: "Light lunch ideas! 🌞\n\n• Big salad with grilled chicken\n• Veggie soup + small sandwich\n• Buddha bowl with lots of veggies\n• Grilled fish with steamed vegetables\n• Turkey lettuce wraps",
            muscle_gain: "Power lunch ideas! 🌞\n\n• Chicken + rice + veggies\n• Salmon with quinoa\n• Beef stir-fry with rice\n• Tuna pasta salad\n• Chicken burrito bowl",
            healthy_skin: "Glow lunch ideas! 🌞\n\n• Salmon salad (omega-3s!)\n• Quinoa veggie bowl\n• Sweet potato + black beans\n• Colorful veggie stir-fry\n• Mediterranean salad",
            default: "Balanced lunch ideas! 🌞\n\n• Grilled chicken salad\n• Veggie wrap\n• Rice bowl with protein\n• Soup and sandwich combo\n• Poke or grain bowl"
        },
        dinner: {
            weight_loss: "Light dinner ideas! 🌙\n\n• Grilled fish + roasted veggies\n• Stir-fried vegetables with tofu\n• Chicken soup\n• Zucchini noodles with marinara\n• Baked salmon with asparagus",
            muscle_gain: "Recovery dinner ideas! 🌙\n\n• Steak with sweet potato\n• Salmon + brown rice + broccoli\n• Chicken stir-fry\n• Pasta with meat sauce\n• Grilled chicken with veggies",
            healthy_skin: "Glow dinner ideas! 🌙\n\n• Baked salmon with veggies\n• Veggie curry with quinoa\n• Grilled fish with salad\n• Tomato-based pasta (antioxidants!)\n• Stir-fried veggies with tofu",
            default: "Balanced dinner ideas! 🌙\n\n• Grilled protein + vegetables\n• Stir-fry with rice\n• Baked fish with salad\n• Lean meat with sweet potato\n• Vegetable curry"
        },
        snack: {
            weight_loss: "Smart snack ideas! 🍎\n\n• Apple slices\n• Small handful of almonds\n• Greek yogurt\n• Carrot sticks + hummus\n• Hard boiled egg",
            muscle_gain: "Protein snack ideas! 🍎\n\n• Protein shake\n• Greek yogurt with nuts\n• Cottage cheese + fruit\n• Trail mix\n• Boiled eggs",
            healthy_skin: "Glow snack ideas! 🍎\n\n• Berries\n• Walnuts (small handful)\n• Cucumber slices\n• Green tea + dark chocolate square\n• Orange or kiwi",
            default: "Healthy snack ideas! 🍎\n\n• Fresh fruit\n• Nuts (small handful)\n• Yogurt\n• Veggies with dip\n• Cheese and crackers"
        }
    };
    
    const goalKey = userGoal || 'default';
    const ideas = mealIdeas[mealType]?.[goalKey] || mealIdeas[mealType]?.default || "I'd love to help! Try asking about breakfast, lunch, dinner, or snacks specifically 🍽️";
    
    addMessage(ideas);
}

/**
 * Analyze product based on user's goal
 */
function analyzeProductForGoal(product) {
    const name = product.product_name || 'This product';
    const sugar = product.sugar_g || 0;
    const protein = product.proteins_g || 0;
    const fiber = product.fiber_g || 0;
    const calories = product.calories || 0;
    
    let analysis = '';
    
    switch (userGoal) {
        case 'weight_loss':
            if (calories > 300) {
                analysis = `${name} is pretty calorie-dense (${calories}kcal/100g). Maybe enjoy it as an occasional treat rather than everyday! 🧡`;
            } else if (fiber > 3) {
                analysis = `${name} has good fiber (${fiber}g)! That'll help keep you full. Nice choice! ✅`;
            } else if (sugar > 15) {
                analysis = `Heads up - ${name} has ${sugar}g of sugar. That might spike your cravings later! Maybe balance it with protein.`;
            } else {
                analysis = `${name} looks reasonable for your goals! Enjoy mindfully 🌟`;
            }
            break;
            
        case 'muscle_gain':
            if (protein > 10) {
                analysis = `Nice! ${name} has ${protein}g of protein - that's great for your gains! 💪`;
            } else if (protein < 5) {
                analysis = `${name} is low on protein (${protein}g). Maybe pair it with eggs, chicken, or a shake for balance!`;
            } else {
                analysis = `${name} has decent protein (${protein}g). Good for a snack, but aim higher for main meals!`;
            }
            break;
            
        case 'healthy_skin':
            if (sugar > 20) {
                analysis = `Hmm, ${name} has ${sugar}g sugar. High sugar can affect your skin - maybe limit this one! ✨`;
            } else if (sugar < 5) {
                analysis = `Low sugar in ${name} - your skin will thank you! Great choice ✨`;
            } else {
                analysis = `${name} is okay for skin goals. Just keep sugar in check overall!`;
            }
            break;
            
        default:
            if (sugar > 20) {
                analysis = `${name} is pretty sweet (${sugar}g sugar). Okay sometimes, but not an everyday bestie! 🧡`;
            } else if (protein > 10 && fiber > 3) {
                analysis = `${name} looks nutritious with good protein and fiber! Solid choice ✅`;
            } else {
                analysis = `${name} is fine in moderation. Balance is everything! 🌟`;
            }
    }
    
    addMessage(analysis);
}

/**
 * Process user's text message
 */
function processUserMessage(message) {
    const lowerMsg = message.toLowerCase();
    
    addMessage(message, 'user');
    
    setTimeout(() => {
        showTyping();
        setTimeout(() => {
            hideTyping();
            
            // Rule-based responses
            if (lowerMsg.includes('hello') || lowerMsg.includes('hi') || lowerMsg.includes('hey')) {
                addMessage("Hey there! 👋 How can I help you today?");
            }
            else if (lowerMsg.includes('good') && (lowerMsg.includes('food') || lowerMsg.includes('eat'))) {
                if (lastScannedProduct) {
                    analyzeProductForGoal(lastScannedProduct);
                } else {
                    addMessage("Scan a food first, and I'll tell you how it fits your goals! 📱");
                }
            }
            else if (lowerMsg.includes('daily') || lowerMsg.includes('everyday')) {
                if (lastScannedProduct) {
                    const sugar = lastScannedProduct.sugar_g || 0;
                    if (sugar > 15) {
                        addMessage(`With ${sugar}g of sugar, this is more of a \"sometimes treat\" than an everyday thing! 🧡`);
                    } else {
                        addMessage("This could work as part of your regular rotation! Just keep variety in mind 🌈");
                    }
                } else {
                    addMessage("Hmm, scan something first and I'll let you know if it's an everyday friend! 📱");
                }
            }
            else if (lowerMsg.includes('alternative') || lowerMsg.includes('suggest') || lowerMsg.includes('better')) {
                addMessage("For better alternatives, look for:\n• Lower sugar options\n• Higher fiber\n• More protein\n• Fewer processed ingredients\n\nCheck the labels and compare! 🔍");
            }
            else if (lowerMsg.includes('thank')) {
                addMessage("You're welcome! Happy to help 🌟 Anything else?");
            }
            else if (lowerMsg.includes('goal') || lowerMsg.includes('change')) {
                addMessage("Want to update your goal? Let's do it!");
                setTimeout(() => showGoalSelection(), 500);
            }
            else if (lowerMsg.includes('tip') || lowerMsg.includes('advice')) {
                showTipsForGoal();
            }
            else if (lowerMsg.includes('bmi') || lowerMsg.includes('weight')) {
                const bmiData = localStorage.getItem('bmiData');
                if (bmiData) {
                    addMessage("I see you've set up your body basics! That helps me give you more personalized tips. Keep tracking and making mindful choices! 💪");
                } else {
                    addMessage("You can set up your body basics on the home screen for more personalized insights! 📏");
                }
            }
            else if (lowerMsg.includes('diet') || lowerMsg.includes('meal plan') || lowerMsg.includes('plan') || lowerMsg.includes('what to eat') || lowerMsg.includes('what should i eat')) {
                showDietGuidance();
            }
            else if (lowerMsg.includes('breakfast') || lowerMsg.includes('lunch') || lowerMsg.includes('dinner') || lowerMsg.includes('snack')) {
                showMealIdeas(lowerMsg);
            }
            else if (lowerMsg.includes('calorie') || lowerMsg.includes('calories')) {
                addMessage("I don't count exact calories, but I can help you spot high-calorie foods! 🔍 Scan something and I'll give you the lowdown. For personalized calorie goals, chatting with a nutritionist is the way to go! 💚");
            }
            else if (lowerMsg.includes('water') || lowerMsg.includes('hydration')) {
                addMessage("Staying hydrated is amazing for energy and skin! 💧 Aim for about 8 glasses a day, more if you're active. Fruits and veggies count too! 🍉");
            }
            else {
                addMessage("I'm still learning! 🤓 Try asking:\n• \"Is this good for my goal?\"\n• \"Can I eat this daily?\"\n• \"Give me a diet plan\"\n• \"Give me tips\"\n• Or scan a food first!");
            }
        }, 800);
    }, 300);
}

/**
 * Send message handler
 */
function sendMessage() {
    const message = chatInput.value.trim();
    if (!message) return;
    
    chatInput.value = '';
    processUserMessage(message);
}

// Chatbot event listeners
chatFab.addEventListener('click', openChat);
chatClose.addEventListener('click', closeChat);
chatSend.addEventListener('click', sendMessage);
chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

// Close modal when clicking outside
chatModal.addEventListener('click', (e) => {
    if (e.target === chatModal) closeChat();
});

// Update last scanned product when displaying results
const originalDisplayResult = displayResult;
displayResult = function(product) {
    lastScannedProduct = product;
    originalDisplayResult(product);
};

// ============================================
// INITIALIZATION
// ============================================

// Initialize points display on load
updatePointsDisplay();

// Log startup message for debugging
console.log("🍎 Food Scanner App initialized!");
console.log("Ready to scan barcodes...");
