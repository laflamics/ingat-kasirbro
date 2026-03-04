package com.catatanharianku.pos;

import android.Manifest;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.util.Log;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.dantsu.escposprinter.EscPosPrinter;
import com.dantsu.escposprinter.connection.bluetooth.BluetoothConnection;
import com.dantsu.escposprinter.connection.bluetooth.BluetoothPrintersConnections;
import com.dantsu.escposprinter.textparser.PrinterTextParserImg;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

@CapacitorPlugin(
    name = "ThermalPrinter",
    permissions = {
        @Permission(strings = {Manifest.permission.BLUETOOTH}, alias = "bluetooth"),
        @Permission(strings = {Manifest.permission.BLUETOOTH_ADMIN}, alias = "bluetoothAdmin"),
        @Permission(strings = {Manifest.permission.BLUETOOTH_CONNECT}, alias = "bluetoothConnect"),
        @Permission(strings = {Manifest.permission.BLUETOOTH_SCAN}, alias = "bluetoothScan")
    }
)
public class ThermalPrinterPlugin extends Plugin {
    
    private static final String TAG = "ThermalPrinterPlugin";
    private static final int PERMISSION_REQUEST_CODE = 1001;

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        if (hasRequiredPermissions()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
        } else {
            JSObject ret = new JSObject();
            ret.put("granted", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (hasRequiredPermissions()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
        } else {
            requestAllPermissions(call, "permissionCallback");
        }
    }

    @PluginMethod
    public void listBluetoothDevices(PluginCall call) {
        if (!hasRequiredPermissions()) {
            call.reject("Bluetooth permissions not granted");
            return;
        }

        try {
            BluetoothConnection[] devices = new BluetoothPrintersConnections().getList();
            JSObject ret = new JSObject();
            
            if (devices == null || devices.length == 0) {
                ret.put("devices", new JSObject[0]);
                call.resolve(ret);
                return;
            }

            JSObject[] deviceList = new JSObject[devices.length];
            for (int i = 0; i < devices.length; i++) {
                JSObject device = new JSObject();
                device.put("name", devices[i].getDevice().getName());
                device.put("address", devices[i].getDevice().getAddress());
                deviceList[i] = device;
            }
            
            ret.put("devices", deviceList);
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Error listing devices", e);
            call.reject("Failed to list Bluetooth devices: " + e.getMessage());
        }
    }

    @PluginMethod
    public void printReceipt(PluginCall call) {
        if (!hasRequiredPermissions()) {
            call.reject("Bluetooth permissions not granted");
            return;
        }

        String formattedText = call.getString("formattedText");
        String deviceAddress = call.getString("deviceAddress");
        
        if (formattedText == null || formattedText.isEmpty()) {
            call.reject("formattedText is required");
            return;
        }

        try {
            BluetoothConnection connection;
            
            if (deviceAddress != null && !deviceAddress.isEmpty()) {
                // Find specific device by address
                BluetoothConnection[] devices = new BluetoothPrintersConnections().getList();
                connection = null;
                
                if (devices != null) {
                    for (BluetoothConnection device : devices) {
                        if (device.getDevice().getAddress().equals(deviceAddress)) {
                            connection = device;
                            break;
                        }
                    }
                }
                
                if (connection == null) {
                    call.reject("Device not found: " + deviceAddress);
                    return;
                }
            } else {
                // Use first paired device
                connection = BluetoothPrintersConnections.selectFirstPaired();
                
                if (connection == null) {
                    call.reject("No paired Bluetooth printer found");
                    return;
                }
            }

            // Create printer instance
            // Parameters: connection, dpi (203 for 58mm), width in mm (48 for 58mm), chars per line (32)
            EscPosPrinter printer = new EscPosPrinter(connection, 203, 48f, 32);
            
            // Print formatted text
            printer.printFormattedTextAndCut(formattedText);
            
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Print successful");
            call.resolve(ret);
            
        } catch (Exception e) {
            Log.e(TAG, "Print error", e);
            call.reject("Print failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void printReceiptWithLogo(PluginCall call) {
        if (!hasRequiredPermissions()) {
            call.reject("Bluetooth permissions not granted");
            return;
        }

        String formattedText = call.getString("formattedText");
        String logoBase64 = call.getString("logoBase64");
        String deviceAddress = call.getString("deviceAddress");
        
        if (formattedText == null || formattedText.isEmpty()) {
            call.reject("formattedText is required");
            return;
        }

        try {
            BluetoothConnection connection;
            
            if (deviceAddress != null && !deviceAddress.isEmpty()) {
                BluetoothConnection[] devices = new BluetoothPrintersConnections().getList();
                connection = null;
                
                if (devices != null) {
                    for (BluetoothConnection device : devices) {
                        if (device.getDevice().getAddress().equals(deviceAddress)) {
                            connection = device;
                            break;
                        }
                    }
                }
                
                if (connection == null) {
                    call.reject("Device not found: " + deviceAddress);
                    return;
                }
            } else {
                connection = BluetoothPrintersConnections.selectFirstPaired();
                
                if (connection == null) {
                    call.reject("No paired Bluetooth printer found");
                    return;
                }
            }

            EscPosPrinter printer = new EscPosPrinter(connection, 203, 48f, 32);
            
            // Add logo if provided
            String finalText = formattedText;
            if (logoBase64 != null && !logoBase64.isEmpty()) {
                try {
                    // Remove data:image prefix if present
                    String base64Image = logoBase64;
                    if (base64Image.contains(",")) {
                        base64Image = base64Image.split(",")[1];
                    }
                    
                    byte[] decodedString = Base64.decode(base64Image, Base64.DEFAULT);
                    Bitmap bitmap = BitmapFactory.decodeByteArray(decodedString, 0, decodedString.length);
                    
                    if (bitmap != null) {
                        String hexImage = PrinterTextParserImg.bitmapToHexadecimalString(printer, bitmap);
                        finalText = "[C]<img>" + hexImage + "</img>\n" + formattedText;
                    }
                } catch (Exception e) {
                    Log.w(TAG, "Failed to process logo, printing without it", e);
                }
            }
            
            printer.printFormattedTextAndCut(finalText);
            
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("message", "Print successful");
            call.resolve(ret);
            
        } catch (Exception e) {
            Log.e(TAG, "Print error", e);
            call.reject("Print failed: " + e.getMessage());
        }
    }

    public boolean hasRequiredPermissions() {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED &&
                   ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED;
        } else {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH) == PackageManager.PERMISSION_GRANTED &&
                   ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_ADMIN) == PackageManager.PERMISSION_GRANTED;
        }
    }
}
