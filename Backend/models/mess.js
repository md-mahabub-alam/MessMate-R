const mongoose = require("mongoose");

const messSchema = new mongoose.Schema({
    // --- Basic Identification ---
    messName: {
        type: String,
        required: [true, "Mess name is required."],
        unique: true,
        trim: true, // Remove leading/trailing whitespace
        index: true // Add index for faster searching
    },

    messPassword: {
        type: String,
        required: [true, "Mess password is required."]
        // Note: Password should be hashed before saving to the database
    },

    managerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: [true, "Manager ID is required."],
        unique: true // A Mess should only have one Manager, and a Manager should only manage one Mess
    },

    // --- Capacity and Rates ---
    totalSeats: {
        type: Number,
        required: [true, "Total number of seats is required."],
        min: [1, "Total seats must be at least 1."] // Add validation
    },

    availableSeats: {
        type: Number,
        // REQUIRED: This field will be set dynamically (see pre-save hook below)
    },

    avgMealRate: {
        type: Number,
        default: 0,
        min: 0
    },
    currentMonthExpense: {
        type: Number,
        default: 0,
        min: [0, "Current month expense cannot be negative."]
    },
    currentMonthMeal: {
        type: Number,
        default: 0,
        min: [0, "Current month meal cannot be negative."]
    },
    monthly_utilities: [
        {
            name: {
                type: String,
                required: true,
                trim: true
            },
            amount: {
                type: Number,
                required: true,
                min: [0, "Utility amount cannot be negative."]
            },
            date: {
                type: Date,
                required: true
            },
            addedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "user",
                required: false
            }
        }
    ],
    daily_expenses: [
        {
            item: {
                type: String,
                required: true,
                trim: true
            },
            amount: {
                type: Number,
                required: true,
                min: [0, "Daily expense amount cannot be negative."]
            },
            date: {
                type: Date,
                required: true
            },
            addedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "user",
                required: false
            }
        }
    ],
    meal_entries: [
        {
            totalMeal: {
                type: Number,
                required: true,
                min: [0, "Meal count cannot be negative."]
            },
            date: {
                type: Date,
                required: true
            }
        }
    ],
    /** Per-member meal counts per calendar day (YYYY-MM-DD). Manager-only writes via API. */
    member_meal_logs: [
        {
            memberId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "user",
                required: true
            },
            dateKey: {
                type: String,
                required: true,
                trim: true
            },
            breakfast: {
                type: Number,
                default: 0,
                min: [0, "Breakfast count cannot be negative."]
            },
            lunch: {
                type: Number,
                default: 0,
                min: [0, "Lunch count cannot be negative."]
            },
            dinner: {
                type: Number,
                default: 0,
                min: [0, "Dinner count cannot be negative."]
            }
        }
    ],

    // --- Structured Location (Major Improvement) ---
    location: {
        division: {
            type: String,
            required: [true, "Division is required."],
            enum: ["Dhaka", "Chittagong", "Khulna", "Rajshahi", "Sylhet", "Barisal", "Rangpur", "Mymensingh"]
        },
        district: {
            type: String,
            required: [true, "District is required."]
        },
        areaThana: {
            type: String,
            required: [true, "Area/Thana is required."]
        },
        latitude: {
            type: Number,
            required: false,
            default: 23.8103 // Default to Dhaka center
        },
        longitude: {
            type: Number,
            required: false,
            default: 90.4125 // Default to Dhaka center
        }
    },

    // --- Members ---
    members: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user"
        }
    ]
}, { 
    timestamps: true,
    collection: "messes" // Explicitly define the collection name
});

// --- Pre-Save Hook (Industry Practice for Dependent Fields) ---
messSchema.pre('save', function(next) {
    // If this is a new document (isNew) or totalSeats has been modified, 
    // and availableSeats is not explicitly set, initialize/update it.
    if (this.isNew) {
        // Set initial available seats to total seats upon creation
        this.availableSeats = this.totalSeats;
    }
    
    // You might also want logic here to ensure availableSeats never exceeds totalSeats 
    // when a document is being updated.

    next();
});


const MessModel = mongoose.model("Mess", messSchema);
if (!mongoose.models.mess) {
    mongoose.model("mess", messSchema);
}
module.exports = MessModel;