/**
 * Hash Table Implementation
 * Used for:
 * 1. Fast vehicle status lookup (key: vehicleId, value: vehicle data)
 * 2. Duplicate incident detection (key: incident hash, value: incident data)
 */
class HashTable {
    constructor(size = 100) {
        this.size = size;
        this.table = new Array(size);
        for (let i = 0; i < size; i++) {
            this.table[i] = [];
        }
    }

    // Hash function using djb2 algorithm
    hash(key) {
        let hash = 5381;
        const keyStr = String(key);
        
        for (let i = 0; i < keyStr.length; i++) {
            hash = ((hash << 5) + hash) + keyStr.charCodeAt(i);
        }
        
        return Math.abs(hash % this.size);
    }

    // Insert or update a key-value pair
    set(key, value) {
        const index = this.hash(key);
        const bucket = this.table[index];

        // Check if key already exists (update)
        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === key) {
                bucket[i][1] = value;
                return;
            }
        }

        // Key doesn't exist, add new entry
        bucket.push([key, value]);
    }

    // Retrieve value by key
    get(key) {
        const index = this.hash(key);
        const bucket = this.table[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === key) {
                return bucket[i][1];
            }
        }

        return null;
    }

    // Check if key exists
    has(key) {
        return this.get(key) !== null;
    }

    // Delete a key-value pair
    delete(key) {
        const index = this.hash(key);
        const bucket = this.table[index];

        for (let i = 0; i < bucket.length; i++) {
            if (bucket[i][0] === key) {
                bucket.splice(i, 1);
                return true;
            }
        }

        return false;
    }

    // Get all keys
    keys() {
        const allKeys = [];
        
        for (let i = 0; i < this.table.length; i++) {
            for (let j = 0; j < this.table[i].length; j++) {
                allKeys.push(this.table[i][j][0]);
            }
        }

        return allKeys;
    }

    // Get all values
    values() {
        const allValues = [];
        
        for (let i = 0; i < this.table.length; i++) {
            for (let j = 0; j < this.table[i].length; j++) {
                allValues.push(this.table[i][j][1]);
            }
        }

        return allValues;
    }

    // Get all entries
    entries() {
        const allEntries = [];
        
        for (let i = 0; i < this.table.length; i++) {
            for (let j = 0; j < this.table[i].length; j++) {
                allEntries.push({
                    key: this.table[i][j][0],
                    value: this.table[i][j][1]
                });
            }
        }

        return allEntries;
    }

    // Get the number of entries
    size() {
        let count = 0;
        
        for (let i = 0; i < this.table.length; i++) {
            count += this.table[i].length;
        }

        return count;
    }

    // Clear all entries
    clear() {
        for (let i = 0; i < this.size; i++) {
            this.table[i] = [];
        }
    }
}

/**
 * Utility function to generate a hash for incident duplicate detection
 * Based on location, type, and time window (5 minutes)
 */
function generateIncidentHash(location, type, timestamp) {
    // Round timestamp to 5-minute intervals
    const timeWindow = Math.floor(timestamp / (5 * 60 * 1000)) * (5 * 60 * 1000);
    
    // Normalize location (round to 3 decimal places)
    const normalizedLat = location.latitude.toFixed(3);
    const normalizedLng = location.longitude.toFixed(3);
    
    // Create composite hash key
    return `${normalizedLat}_${normalizedLng}_${type}_${timeWindow}`;
}

module.exports = { HashTable, generateIncidentHash };
