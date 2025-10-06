/**
 * Priority Queue Implementation using Max Heap
 * Used for managing emergency incidents by severity score
 * Higher severity = Higher priority
 */
class PriorityQueue {
    constructor() {
        this.heap = [];
    }

    // Get parent index
    getParentIndex(index) {
        return Math.floor((index - 1) / 2);
    }

    // Get left child index
    getLeftChildIndex(index) {
        return 2 * index + 1;
    }

    // Get right child index
    getRightChildIndex(index) {
        return 2 * index + 2;
    }

    // Swap two elements in the heap
    swap(index1, index2) {
        [this.heap[index1], this.heap[index2]] = [this.heap[index2], this.heap[index1]];
    }

    // Compare two incidents based on priority
    // Priority: Higher severity first, then earlier timestamp
    comparePriority(incident1, incident2) {
        if (incident1.severity !== incident2.severity) {
            return incident1.severity - incident2.severity;
        }
        // If same severity, earlier timestamp has higher priority (lower timestamp value)
        return incident2.timestamp - incident1.timestamp;
    }

    // Heapify up (bubble up) - used after insertion
    heapifyUp(index) {
        if (index === 0) return;

        const parentIndex = this.getParentIndex(index);
        
        if (this.comparePriority(this.heap[index], this.heap[parentIndex]) > 0) {
            this.swap(index, parentIndex);
            this.heapifyUp(parentIndex);
        }
    }

    // Heapify down (bubble down) - used after extraction
    heapifyDown(index) {
        const leftChildIndex = this.getLeftChildIndex(index);
        const rightChildIndex = this.getRightChildIndex(index);
        let largestIndex = index;

        if (leftChildIndex < this.heap.length && 
            this.comparePriority(this.heap[leftChildIndex], this.heap[largestIndex]) > 0) {
            largestIndex = leftChildIndex;
        }

        if (rightChildIndex < this.heap.length && 
            this.comparePriority(this.heap[rightChildIndex], this.heap[largestIndex]) > 0) {
            largestIndex = rightChildIndex;
        }

        if (largestIndex !== index) {
            this.swap(index, largestIndex);
            this.heapifyDown(largestIndex);
        }
    }

    // Insert a new incident into the priority queue
    enqueue(incident) {
        this.heap.push(incident);
        this.heapifyUp(this.heap.length - 1);
    }

    // Extract the highest priority incident
    dequeue() {
        if (this.isEmpty()) {
            return null;
        }

        if (this.heap.length === 1) {
            return this.heap.pop();
        }

        const maxItem = this.heap[0];
        this.heap[0] = this.heap.pop();
        this.heapifyDown(0);

        return maxItem;
    }

    // Peek at the highest priority incident without removing it
    peek() {
        return this.isEmpty() ? null : this.heap[0];
    }

    // Check if the queue is empty
    isEmpty() {
        return this.heap.length === 0;
    }

    // Get the size of the queue
    size() {
        return this.heap.length;
    }

    // Get all incidents (for display purposes)
    getAll() {
        // Return a copy sorted by priority
        return [...this.heap].sort((a, b) => this.comparePriority(b, a));
    }

    // Remove a specific incident by ID
    removeById(incidentId) {
        const index = this.heap.findIndex(incident => incident._id.toString() === incidentId.toString());
        
        if (index === -1) {
            return false;
        }

        if (index === this.heap.length - 1) {
            this.heap.pop();
            return true;
        }

        this.heap[index] = this.heap.pop();
        
        // Try heapifying both ways
        const parentIndex = this.getParentIndex(index);
        if (index > 0 && this.comparePriority(this.heap[index], this.heap[parentIndex]) > 0) {
            this.heapifyUp(index);
        } else {
            this.heapifyDown(index);
        }

        return true;
    }
}

module.exports = PriorityQueue;
