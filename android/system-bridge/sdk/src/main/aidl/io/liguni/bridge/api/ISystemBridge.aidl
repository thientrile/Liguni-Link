package io.liguni.bridge.api;

// Append methods only. Never reorder existing transaction IDs.
interface ISystemBridge {
    int getApiVersion();
    long getCapabilities();
}
