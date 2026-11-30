"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { DEFAULT_CATEGORIES } from "../Admin Pannel/AdminDashbord";
import { compressImage, safeSaveUserListings } from "../../lib/storageUtils";

// Sample Demo Photos for fast testing
const QUICK_SAMPLE_PHOTOS = [
    { label: "Coaching / Classroom", url: "https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=800&q=80" },
    { label: "Modern Office / Reception", url: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80" },
    { label: "Lab / Computer Center", url: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80" },
    { label: "Workshop / Technician", url: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80" },
    { label: "Storefront / Shop", url: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80" },
    { label: "Medical / Clinic", url: "https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=800&q=80" },
    { label: "Salon & Spa", url: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=800&q=80" },
    { label: "Banquet & Events", url: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=800&q=80" }
];

export default function AddBusinessPage() {
    const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

    // Form fields
    const [companyName, setCompanyName] = useState("");
    const [ownerName, setOwnerName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [city, setCity] = useState("Gorakhpur");
    const [address, setAddress] = useState("");
    const [services, setServices] = useState("");
    const [description, setDescription] = useState("");

    // Category Selection (Main Category + Dynamic Subcategory)
    const [selectedMainCatId, setSelectedMainCatId] = useState("");
    const [selectedSubCatId, setSelectedSubCatId] = useState("");

    // Logo & Images
    const [logo, setLogo] = useState("");
    const [photos, setPhotos] = useState([]);

    // UI state
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [toastNotification, setToastNotification] = useState({ show: false, message: "", type: "success" });

    const showPopup = (msg, type = "success") => {
        setToastNotification({ show: true, message: msg, type });
        setTimeout(() => setToastNotification({ show: false, message: "", type: "success" }), 3500);
    };

    useEffect(() => {
        if (typeof window !== "undefined") {
            const saved = localStorage.getItem("sn_business_categories");
            if (saved) {
                try {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setCategories(parsed);
                    }
                } catch (e) {
                    console.error("Failed to parse categories:", e);
                }
            }

            // Prefill with user session if available
            const savedUser = localStorage.getItem("sn_user_session");
            if (savedUser) {
                try {
                    const u = JSON.parse(savedUser);
                    if (u.name) setOwnerName(u.name);
                    if (u.phone) setPhone(u.phone);
                    if (u.email) setEmail(u.email);
                } catch (e) {}
            }
        }
    }, []);

    // Get sub-categories for selected main category
    const selectedGroup = categories.find((c) => c.id === selectedMainCatId);
    const subCategories = selectedGroup?.items || [];

    // Handle logo file upload
    const handleLogoUpload = async (e) => {
        const file = e.target.files?.[0];
        if (file) {
            try {
                const compressed = await compressImage(file, 240, 240, 0.7);
                setLogo(compressed);
            } catch (err) {
                console.error("Error compressing logo:", err);
            }
        }
    };

    // Handle 3-4 photos upload
    const handlePhotosUpload = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const remaining = 4 - photos.length;
        if (remaining <= 0) return;
        const toProcess = files.slice(0, remaining);

        try {
            const compressedPhotos = await Promise.all(
                toProcess.map((f) => compressImage(f, 640, 480, 0.65))
            );
            setPhotos((prev) => [...prev, ...compressedPhotos.filter(Boolean)].slice(0, 4));
        } catch (err) {
            console.error("Error compressing photos:", err);
        }
    };

    const handleRemovePhoto = (index) => {
        setPhotos((prev) => prev.filter((_, i) => i !== index));
        showPopup("🗑️ फ़ोटो हटा दी गई!", "delete");
    };

    const handleAddSamplePhoto = (url) => {
        if (photos.length < 4) {
            setPhotos((prev) => [...prev, url]);
            showPopup("✓ फ़ोटो जोड़ी गई!");
        }
    };

    // Form Submission
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!companyName.trim() || !phone.trim() || !selectedMainCatId || !selectedSubCatId) {
            showPopup("कृपया सभी आवश्यक फ़ील्ड (कंपनी नाम, मोबाइल नंबर, मुख्य व सब-कैटेगरी) भरें।", "delete");
            return;
        }

        setIsSubmitting(true);

        try {
            const subCatObj = subCategories.find((s) => s.id === selectedSubCatId);
            const subCatTitle = subCatObj ? subCatObj.title : selectedSubCatId;

            // Auto-compress logo if large data URI
            let finalLogo = logo;
            if (finalLogo && typeof finalLogo === "string" && finalLogo.startsWith("data:") && finalLogo.length > 50000) {
                try {
                    finalLogo = await compressImage(finalLogo, 240, 240, 0.7);
                } catch (err) {}
            }

            // Auto-compress photos if large data URIs
            let finalPhotos = photos;
            if (Array.isArray(photos) && photos.length > 0) {
                try {
                    finalPhotos = await Promise.all(
                        photos.map(async (p) => {
                            if (typeof p === "string" && p.startsWith("data:") && p.length > 50000) {
                                return await compressImage(p, 640, 480, 0.65);
                            }
                            return p;
                        })
                    );
                } catch (err) {}
            }

            const newListing = {
                id: `listing-${Date.now()}`,
                title: companyName.trim(),
                owner: ownerName.trim() || "SN Business Vendor",
                logo: finalLogo || "",
                photos: finalPhotos.length > 0 ? finalPhotos : [],
                phone: phone.trim(),
                email: email.trim(),
                city: city,
                address: address.trim() || city,
                category: subCatTitle, // for backwards compatibility
                mainCategory: selectedGroup ? selectedGroup.title : "GENERAL",
                mainCategoryId: selectedMainCatId,
                subCategory: subCatTitle,
                subCategoryId: selectedSubCatId,
                services: services.trim() || subCatTitle,
                description: description.trim() || `${companyName} offers verified ${subCatTitle} services in ${city}.`,
                status: "pending", // Waiting for Admin Approval
                createdAt: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
            };

            if (typeof window !== "undefined") {
                let existing = [];
                const saved = localStorage.getItem("sn_user_listings");
                if (saved) {
                    try {
                        const parsed = JSON.parse(saved);
                        if (Array.isArray(parsed)) {
                            existing = parsed.filter(item => !item.id?.toString().startsWith("biz-"));
                        }
                    } catch (e) {}
                }
                const updated = [newListing, ...existing.filter(l => l.id !== newListing.id)];
                safeSaveUserListings(updated);
                window.dispatchEvent(new Event("storage"));
                window.dispatchEvent(new Event("sn_listings_updated"));
                window.dispatchEvent(new Event("sn_ads_updated"));
            }

            setIsSubmitting(false);
            setIsSubmitted(true);
            showPopup("✓ आपकी लिस्टिंग सफलतापूर्वक सबमिट हो गई! एडमिन द्वारा सत्यापन के बाद यह लाइव हो जाएगी।");
        } catch (error) {
            console.error("Add business submission error:", error);
            showPopup("त्रुटि: लिस्टिंग सबमिट नहीं हो पाई। पुनः प्रयास करें।", "delete");
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans pb-16">
            {/* Top Navigation Bar */}
            <header className="bg-white border-b border-slate-200/80 sticky top-0 z-40 shadow-2xs">
                <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
                    <Link href="/Home" className="flex items-center gap-2 group">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#1967d2] to-blue-500 flex items-center justify-center text-white font-black text-sm shadow-xs group-hover:scale-105 transition-transform">
                            SN
                        </div>
                        <div>
                            <span className="text-base font-black text-slate-900 tracking-tight">SN Business</span>
                            <span className="text-[10px] text-blue-600 font-bold block leading-none">Free Business Registration</span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-3">
                        <Link
                            href="/Home"
                            className="text-xs font-bold text-slate-600 hover:text-blue-600 transition-colors"
                        >
                            ← Back to Home
                        </Link>
                        <Link
                            href="/user"
                            className="px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold transition-all shadow-2xs"
                        >
                            User Dashboard
                        </Link>
                    </div>
                </div>
            </header>

            {/* Header Banner */}
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white py-10 px-4">
                <div className="max-w-3xl mx-auto text-center space-y-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-white/15 text-white border border-white/20 backdrop-blur-xs">
                        ★ Get Verified Clients Online
                    </span>
                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight">
                        Register Your Business on SN Business
                    </h1>
                    <p className="text-xs sm:text-sm text-blue-100 max-w-xl mx-auto leading-relaxed">
                        अपनी कंपनी, लोगो, 3-4 तस्वीरें व सेवाएं जोड़ें। एडमिन अप्रूवल के बाद आपका प्रोफाइल होमपेज की संबंधित कैटेगरी में तुरंत लाइव दिखने लगेगा।
                    </p>
                </div>
            </div>

            {/* Main Form Container */}
            <main className="max-w-3xl mx-auto px-4 -mt-6">
                {isSubmitted ? (
                    <div className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/90 shadow-xl text-center space-y-4 animate-in fade-in zoom-in duration-200">
                        <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto text-3xl shadow-sm">
                            ✓
                        </div>
                        <h2 className="text-2xl font-black text-slate-900">
                            व्यवसाय पंजीकरण सफलतापूर्वक सबमिट हो गया!
                        </h2>
                        <div className="bg-emerald-50 text-emerald-800 p-4 rounded-2xl border border-emerald-200 text-xs leading-relaxed max-w-lg mx-auto">
                            <p className="font-bold text-sm mb-1">
                                स्थिति: ⏳ एडमिन सत्यापन के लिए भेजा गया (Pending Admin Approval)
                            </p>
                            <p>
                                आपके व्यवसाय <strong>&quot;{companyName}&quot;</strong> का विवरण एडमिन पैनल में पहुँच गया है। एडमिन द्वारा स्वीकृत (Approved) होते ही यह <strong>{selectedGroup?.title} → {subCategories.find((s) => s.id === selectedSubCatId)?.title}</strong> कैटेगरी में 3-4 तस्वीरों, लोगो और संपर्क नंबर के साथ लाइव दिखेगा।
                            </p>
                        </div>

                        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                            <Link
                                href="/Home"
                                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all"
                            >
                                होमपेज पर जाएं (Go to Homepage)
                            </Link>
                            <button
                                onClick={() => {
                                    setIsSubmitted(false);
                                    setCompanyName("");
                                    setAddress("");
                                    setPhotos([]);
                                    setLogo("");
                                }}
                                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs transition-all"
                            >
                                + अन्य व्यवसाय जोड़ें
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-200/90 shadow-lg space-y-6">
                        
                        {/* Step 1: Owner & Company Details */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                    1
                                </span>
                                <h3 className="text-sm sm:text-base font-black text-slate-900">
                                    Company &amp; Owner Details (कंपनी व मालिक का विवरण)
                                </h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Company / Business Name (कंपनी/संस्थान का नाम) <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={companyName}
                                        onChange={(e) => setCompanyName(e.target.value)}
                                        placeholder="उदा: ऑक्सफ़ोर्ड आईएएस अकेडमी / साईं ऑटो केयर"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Owner / Manager Name (मालिक का नाम) <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={ownerName}
                                        onChange={(e) => setOwnerName(e.target.value)}
                                        placeholder="उदा: अभिषेक चौधरी"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Mobile / WhatsApp Number (मोबाइल नंबर) <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="उदा: 9876543210"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Email / Website (वैकल्पिक)
                                    </label>
                                    <input
                                        type="text"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="contact@mybusiness.com"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Step 2: Category & Subcategory Selection (The Core Request) */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                    2
                                </span>
                                <h3 className="text-sm sm:text-base font-black text-slate-900">
                                    Select Category &amp; Sub-Category (कैटेगरी का चुनाव)
                                </h3>
                            </div>

                            <p className="text-xs text-slate-500">
                                पहले मुख्य कैटेगरी चुनें (जैसे Educational Hub, Offers &amp; Events आदि), फिर उसके अंदर की सटीक सब-कैटेगरी चुनें (जैसे Coaching Classes, IAS Academy आदि)।
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Main Category */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Main Category (मुख्य श्रेणी) <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        required
                                        value={selectedMainCatId}
                                        onChange={(e) => {
                                            setSelectedMainCatId(e.target.value);
                                            setSelectedSubCatId(""); // Reset sub-category on main change
                                        }}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer bg-white"
                                    >
                                        <option value="">-- मुख्य कैटेगरी चुनें (Select Category) --</option>
                                        {categories.map((cat) => (
                                            <option key={cat.id} value={cat.id}>
                                                {cat.title} ({cat.subtitle || ""})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Dynamic Sub-Category */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Sub-Category (सब-कैटेगरी / शाखा) <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        required
                                        disabled={!selectedMainCatId}
                                        value={selectedSubCatId}
                                        onChange={(e) => setSelectedSubCatId(e.target.value)}
                                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold outline-none cursor-pointer ${
                                            !selectedMainCatId
                                                ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                                : "bg-white text-blue-700 border-blue-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                                        }`}
                                    >
                                        <option value="">
                                            {selectedMainCatId ? "-- सब-कैटेगरी चुनें (Select Sub-Category) --" : "पहले मुख्य कैटेगरी चुनें"}
                                        </option>
                                        {subCategories.map((sub) => (
                                            <option key={sub.id} value={sub.id}>
                                                {sub.title} {sub.sub ? `(${sub.sub})` : ""}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Step 3: Location & Address */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                    3
                                </span>
                                <h3 className="text-sm sm:text-base font-black text-slate-900">
                                    Location &amp; Address (शहर व पता)
                                </h3>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        City (शहर) <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer bg-white"
                                    >
                                        <option value="Gorakhpur">Gorakhpur (गोरखपुर)</option>
                                        <option value="Sant Kabir Nagar">Sant Kabir Nagar (संत कबीर नगर)</option>
                                        <option value="Basti">Basti (बस्ती)</option>
                                        <option value="Khalilabad">Khalilabad (खलीलाबाद)</option>
                                        <option value="Lucknow">Lucknow (लखनऊ)</option>
                                        <option value="Varanasi">Varanasi (वाराणसी)</option>
                                    </select>
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Full Address / Landmark (पूरा पता) <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        placeholder="उदा: शॉप नं. 12, गोलघर, निकट बैंक ऑफ बड़ौदा"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Step 4: Company Logo & 3-4 Photos (Crucial Request) */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                    4
                                </span>
                                <h3 className="text-sm sm:text-base font-black text-slate-900">
                                    Company Logo &amp; 3-4 Photos (कंपनी का लोगो व 3 से 4 फ़ोटो)
                                </h3>
                            </div>

                            <p className="text-xs text-slate-500">
                                वेबसाइट पर आपके प्रोफाइल कार्ड पर ये तस्वीरें व लोगो दर्शकों को दिखेंगे।
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Company Logo Upload */}
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Company Logo (कंपनी का लोगो)
                                    </label>
                                    <div className="flex items-center gap-3">
                                        <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                                            {logo ? (
                                                <img src={logo} alt="Logo" className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-xs text-slate-400 font-bold">Logo</span>
                                            )}
                                        </div>
                                        <div className="space-y-1.5 flex-1">
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleLogoUpload}
                                                className="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                                            />
                                            <input
                                                type="text"
                                                value={logo}
                                                onChange={(e) => setLogo(e.target.value)}
                                                placeholder="या लोगो का वेब लिंक डालें"
                                                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-[11px] font-mono text-slate-800 outline-none"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* 3-4 Work/Company Photos */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="block text-xs font-bold text-slate-700">
                                            Company / Work Photos ({photos.length}/4) <span className="text-red-500">*</span>
                                        </label>
                                        <span className="text-[10px] text-blue-600 font-bold">3 से 4 तस्वीरें जोड़ें</span>
                                    </div>

                                    <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        disabled={photos.length >= 4}
                                        onChange={handlePhotosUpload}
                                        className="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer disabled:opacity-50"
                                    />

                                    {/* Uploaded Photos Grid */}
                                    <div className="grid grid-cols-4 gap-2 pt-1">
                                        {photos.map((p, idx) => (
                                            <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group">
                                                <img src={p} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemovePhoto(idx)}
                                                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center font-bold opacity-80 hover:opacity-100 shadow-xs cursor-pointer"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        ))}
                                        {Array.from({ length: Math.max(0, 4 - photos.length) }).map((_, i) => (
                                            <div key={i} className="aspect-square rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400 font-semibold bg-slate-50">
                                                +{photos.length + i + 1}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Quick Sample Photos for Fast Testing */}
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-1.5">
                                <span className="text-[11px] font-bold text-slate-600 block">
                                    💡 त्वरित परीक्षण हेतु नमूना तस्वीरें (Quick Sample Photos - 1-Click to Add):
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {QUICK_SAMPLE_PHOTOS.map((sample) => (
                                        <button
                                            key={sample.label}
                                            type="button"
                                            disabled={photos.length >= 4}
                                            onClick={() => handleAddSamplePhoto(sample.url)}
                                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-600 text-[10px] font-bold text-slate-700 transition-all cursor-pointer disabled:opacity-40"
                                        >
                                            + {sample.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Step 5: Services & Description */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <span className="w-6 h-6 rounded-full bg-blue-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                                    5
                                </span>
                                <h3 className="text-sm sm:text-base font-black text-slate-900">
                                    Services &amp; Description (दी जाने वाली सेवाएं व विवरण)
                                </h3>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        Services Offered (सेवाएं क्या क्या हैं) <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={services}
                                        onChange={(e) => setServices(e.target.value)}
                                        placeholder="उदा: Foundation Course, AC Classes, Doubt Sessions, Library Facility"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                                    />
                                    <span className="text-[10px] text-slate-400 mt-1 block">
                                        कॉमा (,) लगाकर 3-5 मुख्य सेवाएं लिखें।
                                    </span>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        About Your Business / Details (संक्षिप्त परिचय)
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="अपने व्यवसाय, अनुभव, विशेष छूट या सुविधाओं के बारे में लिखें..."
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none resize-none"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <div className="text-xs text-slate-500">
                                🛡️ सबमिट करने पर यह एडमिन पैनल में जाएगा और अप्रूवल मिलते ही लाइव हो जाएगा।
                            </div>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs sm:text-sm shadow-lg shadow-blue-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                            >
                                {isSubmitting ? "सबमिट हो रहा है..." : "✓ Register Business (पंजीकरण सबमिट करें)"}
                            </button>
                        </div>
                    </form>
                )}
            </main>

            {/* Global Toast Notification Popup */}
            {toastNotification.show && (
                <div className="fixed top-6 right-6 z-[99999] max-w-md w-auto animate-in fade-in slide-in-from-top-4 duration-200">
                    <div className={`px-5 py-4 rounded-2xl shadow-2xl flex items-center gap-3.5 border-2 text-xs sm:text-sm font-bold text-white ${
                        toastNotification.type === "delete"
                            ? "bg-rose-900/98 border-rose-500 shadow-rose-950/50"
                            : "bg-emerald-900/98 border-emerald-400 shadow-emerald-950/50"
                    }`}>
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            toastNotification.type === "delete" ? "bg-rose-500/30 text-rose-300" : "bg-emerald-500/30 text-emerald-200 text-lg"
                        }`}>
                            {toastNotification.type === "delete" ? "🗑️" : "✓"}
                        </div>
                        <span className="leading-snug flex-1">{toastNotification.message}</span>
                        <button
                            type="button"
                            onClick={() => setToastNotification({ show: false, message: "", type: "success" })}
                            className="text-white/60 hover:text-white text-xs px-1.5 py-0.5 rounded cursor-pointer"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
