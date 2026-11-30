// Utility for client-side image compression and safe localStorage operations

/**
 * Resizes and compresses an image File into a lightweight Base64 JPEG string (~20KB-40KB).
 * Prevents localStorage QuotaExceededError when storing business logos and work photos.
 */
export const compressImage = (file, maxWidth = 640, maxHeight = 480, quality = 0.65) => {
    return new Promise((resolve) => {
        if (!file) {
            resolve("");
            return;
        }

        // If it's already a URL string or small payload, return as-is
        if (typeof file === "string") {
            resolve(file);
            return;
        }

        if (!file.type || !file.type.startsWith("image/")) {
            resolve("");
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let { width, height } = img;

                // Scale down while maintaining aspect ratio
                if (width > height) {
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }
                } else {
                    if (height > maxHeight) {
                        width = Math.round((width * maxHeight) / height);
                        height = maxHeight;
                    }
                }

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    resolve(e.target.result);
                    return;
                }

                ctx.drawImage(img, 0, 0, width, height);

                // Export as compressed JPEG
                try {
                    const compressed = canvas.toDataURL("image/jpeg", quality);
                    resolve(compressed);
                } catch (err) {
                    resolve(e.target.result);
                }
            };
            img.onerror = () => resolve("");
            img.src = e.target.result;
        };
        reader.onerror = () => resolve("");
        reader.readAsDataURL(file);
    });
};

/**
 * Safely saves listings to localStorage with automatic QuotaExceeded handling.
 * Never throws runtime errors.
 */
export const safeSaveUserListings = (listings) => {
    if (typeof window === "undefined") return false;

    try {
        localStorage.setItem("sn_user_listings", JSON.stringify(listings));
        return true;
    } catch (e) {
        console.warn("Storage quota exceeded! Performing auto-optimization...", e);

        // Tier 1 recovery: Compress heavy image arrays
        try {
            const optimized = listings.map((item, index) => {
                // Keep photos for recent listings, reduce to 2 for older ones
                if (index > 3) {
                    return {
                        ...item,
                        photos: Array.isArray(item.photos) ? item.photos.slice(0, 2) : [],
                    };
                }
                return item;
            });
            localStorage.setItem("sn_user_listings", JSON.stringify(optimized));
            return true;
        } catch (err1) {
            console.warn("Tier 1 recovery failed, attempting Tier 2 emergency save...", err1);

            // Tier 2 recovery: Strip oversized data URI photos if quota is completely maxed
            try {
                const emergencyList = listings.map((item) => ({
                    ...item,
                    photos: (item.photos || []).filter(p => typeof p === "string" && !p.startsWith("data:")).slice(0, 1),
                    logo: item.logo && item.logo.startsWith("data:") ? "" : item.logo
                }));
                localStorage.setItem("sn_user_listings", JSON.stringify(emergencyList));
                return true;
            } catch (err2) {
                console.error("Emergency storage save failed:", err2);
                return false;
            }
        }
    }
};

/**
 * General safe wrapper for localStorage.setItem to avoid unhandled QuotaExceededError
 */
export const safeSetItem = (key, value) => {
    if (typeof window === "undefined") return false;
    try {
        localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
        return true;
    } catch (e) {
        console.warn(`localStorage quota exceeded for key '${key}':`, e);
        return false;
    }
};

/**
 * Clean any bloated previous listings from localStorage on load.
 */
export const sanitizeStoredListings = () => {
    if (typeof window === "undefined") return [];

    try {
        const raw = localStorage.getItem("sn_user_listings");
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];

        // Filter out dummy items
        const clean = parsed.filter(item => !item.id?.toString().startsWith("biz-"));
        if (clean.length !== parsed.length) {
            safeSaveUserListings(clean);
        }
        return clean;
    } catch (e) {
        return [];
    }
};
