package com.medikiosk.app;

import android.Manifest;
import android.content.Context;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import java.util.HashMap;

@CapacitorPlugin(name = "Printer")
public class PrinterPlugin extends Plugin {

    private static final String TAG = "PrinterPlugin";
    private UsbDevice printerDevice;
    private UsbDeviceConnection connection;
    private UsbInterface printerInterface;
    private UsbEndpoint endpointOut;

    @Override
    public void load() {
        Log.d(TAG, "PrinterPlugin loaded");
    }

    @PluginMethod
    public void connect(PluginCall call) {
        Log.d(TAG, "=== CONNECT START ===");

        try {
            UsbManager usbManager = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
            if (usbManager == null) {
                call.reject("USB Manager not available");
                return;
            }

            HashMap<String, UsbDevice> deviceList = usbManager.getDeviceList();
            Log.d(TAG, "Found " + deviceList.size() + " USB devices");

            // Find printer device (interface class 7)
            UsbDevice targetDevice = null;
            for (UsbDevice device : deviceList.values()) {
                Log.d(TAG, "Device: " + device.getDeviceName() +
                        " Product: " + device.getProductName() +
                        " Interfaces: " + device.getInterfaceCount());

                for (int i = 0; i < device.getInterfaceCount(); i++) {
                    UsbInterface intf = device.getInterface(i);
                    Log.d(TAG, "  Interface " + i + " class: " + intf.getInterfaceClass());

                    if (intf.getInterfaceClass() == 7) { // USB_CLASS_PRINTER
                        targetDevice = device;
                        printerInterface = intf;
                        Log.d(TAG, "Found printer interface!");
                        break;
                    }
                }
                if (targetDevice != null)
                    break;
            }

            if (targetDevice == null) {
                call.reject("No USB printer found");
                return;
            }

            // Check permission
            if (!usbManager.hasPermission(targetDevice)) {
                Log.e(TAG, "No USB permission for device");
                call.reject("PERMISSION_DENIED: Please grant USB permission first");
                return;
            }

            // Open connection
            connection = usbManager.openDevice(targetDevice);
            if (connection == null) {
                call.reject("Failed to open USB device");
                return;
            }

            // Claim interface
            if (!connection.claimInterface(printerInterface, true)) {
                connection.close();
                call.reject("Failed to claim USB interface");
                return;
            }

            // Find output endpoint
            for (int i = 0; i < printerInterface.getEndpointCount(); i++) {
                UsbEndpoint ep = printerInterface.getEndpoint(i);
                if (ep.getDirection() == android.hardware.usb.UsbConstants.USB_DIR_OUT) {
                    endpointOut = ep;
                    Log.d(TAG, "Found output endpoint: " + ep.getAddress());
                    break;
                }
            }

            if (endpointOut == null) {
                connection.releaseInterface(printerInterface);
                connection.close();
                call.reject("No output endpoint found");
                return;
            }

            printerDevice = targetDevice;
            Log.d(TAG, "=== CONNECT SUCCESS ===");
            call.resolve();

        } catch (Exception e) {
            Log.e(TAG, "Connect error: " + e.getMessage(), e);
            call.reject("Connect error: " + e.getMessage());
        }
    }

    @PluginMethod
    public void printText(PluginCall call) {
        String text = call.getString("text");
        if (connection == null || endpointOut == null) {
            call.reject("Not connected");
            return;
        }

        try {
            byte[] data = text.getBytes("UTF-8");
            int transferred = connection.bulkTransfer(endpointOut, data, data.length, 5000);

            if (transferred < 0) {
                call.reject("Failed to send data");
            } else {
                Log.d(TAG, "Sent " + transferred + " bytes");
                call.resolve();
            }
        } catch (Exception e) {
            Log.e(TAG, "Print error: " + e.getMessage(), e);
            call.reject("Print error: " + e.getMessage());
        }
    }

    @PluginMethod
    public void printRaw(PluginCall call) {
        String base64 = call.getString("data");
        if (connection == null || endpointOut == null) {
            call.reject("Not connected");
            return;
        }

        try {
            byte[] data = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
            int transferred = connection.bulkTransfer(endpointOut, data, data.length, 5000);

            if (transferred < 0) {
                call.reject("Failed to send data");
            } else {
                Log.d(TAG, "Sent " + transferred + " bytes of raw data");
                call.resolve();
            }
        } catch (Exception e) {
            Log.e(TAG, "PrintRaw error: " + e.getMessage(), e);
            call.reject("PrintRaw error: " + e.getMessage());
        }
    }

    @PluginMethod
    public void getUsbPrinters(PluginCall call) {
        try {
            UsbManager usbManager = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
            if (usbManager == null) {
                call.reject("USB Manager not available");
                return;
            }

            HashMap<String, UsbDevice> deviceList = usbManager.getDeviceList();
            JSArray printers = new JSArray();

            for (UsbDevice device : deviceList.values()) {
                for (int i = 0; i < device.getInterfaceCount(); i++) {
                    if (device.getInterface(i).getInterfaceClass() == 7) {
                        JSObject printer = new JSObject();
                        printer.put("name", device.getProductName() != null ? device.getProductName() : "USB Printer");
                        printer.put("address", device.getDeviceName());
                        printer.put("deviceId", device.getDeviceId());
                        printer.put("hasPermission", usbManager.hasPermission(device));
                        printers.put(printer);
                        break;
                    }
                }
            }

            JSObject result = new JSObject();
            result.put("printers", printers);
            call.resolve(result);

        } catch (Exception e) {
            call.reject("Error: " + e.getMessage());
        }
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        // Permission is handled by Android system dialog automatically
        // when we try to open the device
        JSObject result = new JSObject();
        result.put("granted", true);
        result.put("status", "Use connect() to trigger permission dialog");
        call.resolve(result);
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        try {
            if (connection != null) {
                if (printerInterface != null) {
                    connection.releaseInterface(printerInterface);
                }
                connection.close();
            }
            connection = null;
            printerDevice = null;
            printerInterface = null;
            endpointOut = null;

            Log.d(TAG, "Disconnected");
            call.resolve();
        } catch (Exception e) {
            call.reject("Disconnect error: " + e.getMessage());
        }
    }
}
