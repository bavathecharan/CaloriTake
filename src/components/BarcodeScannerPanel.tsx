import React, { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { Camera, Loader2, ScanBarcode, Upload } from 'lucide-react';
import {
  EnergyUnit,
  FoodItem,
  LoggedEntry,
  MealType,
} from '../types/nutrition';
import {
  convertEnergy,
  formatEnergyDual,
} from '../utils/nutritionEngine';
import {
  fetchFoodByBarcode,
  ScannedFoodProduct,
} from '../services/openFoodFacts';

interface BarcodeScannerPanelProps {
  meal: MealType;
  mealLabel: string;
  selectedDate: string;
  unit: EnergyUnit;
  onAddEntry: (entry: Omit<LoggedEntry, 'id'>) => void;
  onSaveCustomFood: (food: Omit<FoodItem, 'id' | 'isCustom'>) => FoodItem;
  onDone: () => void;
}

const SAMPLE_BARCODES: { code: string; label: string }[] = [
  { code: '3017620422003', label: 'Nutella (3017620422003)' },
  { code: '5449000000996', label: 'Coca-Cola (5449000000996)' },
  { code: '3228857000166', label: 'Wholemeal Bread (3228857000166)' },
];

export function BarcodeScannerPanel({
  meal,
  mealLabel,
  selectedDate,
  unit,
  onAddEntry,
  onSaveCustomFood,
  onDone,
}: BarcodeScannerPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastScannedRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(true);
  const [cameraStatus, setCameraStatus] = useState<
    'initializing' | 'scanning' | 'denied' | 'unavailable' | 'paused'
  >('initializing');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(
    undefined
  );

  const [manualBarcode, setManualBarcode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [scannedProduct, setScannedProduct] =
    useState<ScannedFoodProduct | null>(null);
  const [basis, setBasis] = useState<'serving' | '100g'>('serving');
  const [servingsInput, setServingsInput] = useState('1');
  const [saveToLibrary, setSaveToLibrary] = useState(true);

  useEffect(() => {
    let active = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraError('Camera access is not supported in this browser.');
      setCameraActive(false);
      return;
    }

    BrowserMultiFormatReader.listVideoInputDevices()
      .then((list) => {
        if (!active) return;
        setDevices(list);
        if (list.length === 0) {
          setCameraStatus('unavailable');
          setCameraError('No camera detected on this device.');
          setCameraActive(false);
          return;
        }
        const preferred = list.find((d) =>
          /back|rear|environment/i.test(d.label)
        );
        setSelectedDeviceId((preferred ?? list[0]).deviceId);
      })
      .catch(() => {
        // Device labels may require permission first
      });

    return () => {
      active = false;
    };
  }, []);

  async function lookupBarcode(code: string) {
    const cleaned = code.replace(/\s+/g, '').trim();
    if (!cleaned) return;
    setManualBarcode(cleaned);
    setLookupLoading(true);
    setLookupError(null);
    try {
      const product = await fetchFoodByBarcode(cleaned);
      setScannedProduct(product);
      setBasis(product.perServing ? 'serving' : '100g');
      setServingsInput('1');
      setCameraActive(false);
      setCameraStatus('paused');
    } catch (err) {
      setScannedProduct(null);
      setLookupError(
        err instanceof Error
          ? err.message
          : 'Unable to retrieve product data from Open Food Facts.'
      );
      lastScannedRef.current = null;
    } finally {
      setLookupLoading(false);
    }
  }

  useEffect(() => {
    if (!cameraActive || !videoRef.current) {
      if (controlsRef.current) {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
      return;
    }

    let mounted = true;
    const reader = new BrowserMultiFormatReader();
    setCameraStatus('initializing');
    setCameraError(null);

    const startScanner = async () => {
      try {
        await reader.decodeFromVideoDevice(
          selectedDeviceId,
          videoRef.current!,
          (result, _err, controls) => {
            controlsRef.current = controls;
            if (!mounted) {
              controls.stop();
              return;
            }
            setCameraStatus((prev) =>
              prev === 'initializing' ? 'scanning' : prev
            );

            if (result) {
              const code = result.getText();
              if (code && code !== lastScannedRef.current) {
                lastScannedRef.current = code;
                void lookupBarcode(code);
              }
            }
          }
        );

        if (mounted && devices.length === 0) {
          BrowserMultiFormatReader.listVideoInputDevices()
            .then((list) => {
              if (mounted && list.length > 0) setDevices(list);
            })
            .catch(() => {});
        }
      } catch (err) {
        if (!mounted) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (/notallowed|permission|denied/i.test(msg)) {
          setCameraStatus('denied');
          setCameraError(
            'Camera permission was denied. Allow camera access in your browser or enter/upload a barcode below.'
          );
        } else {
          setCameraStatus('unavailable');
          setCameraError(
            'Could not access the device camera. Enter a barcode manually or upload a barcode photo below.'
          );
        }
        setCameraActive(false);
      }
    };

    void startScanner();

    return () => {
      mounted = false;
      if (controlsRef.current) {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraActive, selectedDeviceId]);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLookupError(null);
    setLookupLoading(true);
    const reader = new BrowserMultiFormatReader();
    const objectUrl = URL.createObjectURL(file);
    try {
      const result = await reader.decodeFromImageUrl(objectUrl);
      await lookupBarcode(result.getText());
    } catch {
      setLookupLoading(false);
      setLookupError(
        'No readable barcode detected in that image. Try a sharper photo or enter the digits manually.'
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
      e.target.value = '';
    }
  }

  function handleResumeCamera() {
    lastScannedRef.current = null;
    setScannedProduct(null);
    setLookupError(null);
    setCameraActive(true);
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    lastScannedRef.current = manualBarcode.trim();
    void lookupBarcode(manualBarcode);
  }

  const activeBasis =
    scannedProduct &&
    (basis === 'serving' && scannedProduct.perServing
      ? scannedProduct.perServing
      : scannedProduct.per100g);

  const numericServings = Math.max(0.1, Number.parseFloat(servingsInput) || 1);

  function handleLogScannedProduct() {
    if (!scannedProduct || !activeBasis) return;

    const now = new Date();
    const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    let foodId = `barcode-${scannedProduct.barcode}`;
    if (saveToLibrary) {
      const saved = onSaveCustomFood({
        name: scannedProduct.name,
        category: scannedProduct.category,
        servingLabel: activeBasis.label,
        servingGrams: activeBasis.grams,
        kj: activeBasis.kj,
        protein: activeBasis.protein,
        carbs: activeBasis.carbs,
        fat: activeBasis.fat,
        fiber: activeBasis.fiber,
        sodiumMg: activeBasis.sodiumMg,
      });
      foodId = saved.id;
    }

    onAddEntry({
      date: selectedDate,
      meal,
      foodId,
      name: scannedProduct.name,
      category: scannedProduct.category,
      servingLabel: activeBasis.label,
      servings: numericServings,
      kj: Math.round(activeBasis.kj * numericServings),
      protein: Math.round(activeBasis.protein * numericServings * 10) / 10,
      carbs: Math.round(activeBasis.carbs * numericServings * 10) / 10,
      fat: Math.round(activeBasis.fat * numericServings * 10) / 10,
      fiber: Math.round(activeBasis.fiber * numericServings * 10) / 10,
      sodiumMg: Math.round(activeBasis.sodiumMg * numericServings),
      loggedAt,
    });
    onDone();
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-5">
      {!scannedProduct && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {cameraStatus === 'scanning' &&
                'Point camera at an EAN-13, UPC-A, or EAN-8 food barcode'}
              {cameraStatus === 'initializing' && 'Starting device camera...'}
              {cameraStatus === 'paused' && 'Camera paused'}
              {(cameraStatus === 'denied' || cameraStatus === 'unavailable') &&
                'Camera unavailable — use manual barcode lookup or upload a photo'}
            </div>

            <div className="flex items-center gap-2">
              {devices.length > 1 && (
                <select
                  value={selectedDeviceId ?? ''}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  aria-label="Select camera"
                  className="px-2.5 py-1 text-xs bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                >
                  {devices.map((d, idx) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Photo</span>
              </button>
            </div>
          </div>

          {cameraActive ? (
            <div className="relative bg-[#0F172A] rounded-xl overflow-hidden aspect-video max-h-64 w-full flex items-center justify-center border border-slate-200 dark:border-slate-800">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="w-64 h-28 border-2 border-[#10B981]/80 rounded-lg shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
              </div>
              {cameraStatus === 'initializing' && (
                <div className="absolute inset-0 bg-[#0F172A]/75 flex items-center justify-center gap-2 text-xs text-[#FFFFFF]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Requesting camera access...</span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {cameraError ?? 'Camera scanning is currently paused.'}
              </div>
              <button
                type="button"
                onClick={handleResumeCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 bg-[#4F46E5]/10 dark:bg-[#4F46E5]/20 hover:bg-[#4F46E5]/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Start Camera</span>
              </button>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleManualSubmit} className="space-y-2">
        <label
          htmlFor="manual-barcode-input"
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          Barcode Lookup (Open Food Facts Database)
        </label>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <ScanBarcode className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="manual-barcode-input"
              type="text"
              inputMode="numeric"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value)}
              placeholder="Scan or enter barcode digits (e.g. 3017620422003)"
              className="w-full pl-9 pr-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>
          <button
            type="submit"
            disabled={lookupLoading || !manualBarcode.trim()}
            className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#0F172A] dark:bg-[#4F46E5] hover:bg-slate-800 dark:hover:bg-indigo-700 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {lookupLoading ? 'Looking up...' : 'Look Up'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>Try sample:</span>
          {SAMPLE_BARCODES.map((s) => (
            <button
              key={s.code}
              type="button"
              onClick={() => void lookupBarcode(s.code)}
              className="text-[#4F46E5] dark:text-indigo-400 hover:underline font-mono"
            >
              {s.label}
            </button>
          ))}
        </div>
      </form>

      {lookupError && (
        <div className="p-3.5 text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg">
          {lookupError}
        </div>
      )}

      {scannedProduct && activeBasis && (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Barcode {scannedProduct.barcode}
                {scannedProduct.quantity ? ` · ${scannedProduct.quantity}` : ''} ·{' '}
                {scannedProduct.category}
              </div>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#FFFFFF] mt-0.5">
                {scannedProduct.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleResumeCamera}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#FFFFFF] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Scan Another</span>
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              {scannedProduct.perServing ? (
                <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setBasis('serving')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                      basis === 'serving'
                        ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Per Serving ({scannedProduct.perServing.label})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBasis('100g')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                      basis === '100g'
                        ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Per 100 g
                  </button>
                </div>
              ) : (
                <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Nutrition Basis: Per 100 g (serving size not listed on label)
                </div>
              )}

              <div className="flex items-center gap-2">
                <label
                  htmlFor="scanned-servings"
                  className="text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Multiplier
                </label>
                <input
                  id="scanned-servings"
                  type="number"
                  min="0.1"
                  max="20"
                  step="0.25"
                  value={servingsInput}
                  onChange={(e) => setServingsInput(e.target.value)}
                  className="w-20 px-2.5 py-1 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 font-mono tabular-nums">
              <div>
                <div className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  Energy
                </div>
                <div className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  {convertEnergy(activeBasis.kj * numericServings, unit).toLocaleString()}{' '}
                  {unit}
                </div>
              </div>
              <div>
                <div className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  Protein
                </div>
                <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {(activeBasis.protein * numericServings).toFixed(1)} g
                </div>
              </div>
              <div>
                <div className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  Carbs
                </div>
                <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {(activeBasis.carbs * numericServings).toFixed(1)} g
                </div>
              </div>
              <div>
                <div className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  Fat
                </div>
                <div className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {(activeBasis.fat * numericServings).toFixed(1)} g
                </div>
              </div>
              <div>
                <div className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  Fiber
                </div>
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {(activeBasis.fiber * numericServings).toFixed(1)} g
                </div>
              </div>
              <div>
                <div className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  Sodium
                </div>
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {Math.round(activeBasis.sodiumMg * numericServings)} mg
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Total energy: {formatEnergyDual(activeBasis.kj * numericServings, unit)}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToLibrary}
                  onChange={(e) => setSaveToLibrary(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-[#4F46E5] focus:ring-[#4F46E5]"
                />
                <span>Save product to Food Library</span>
              </label>

              <button
                type="button"
                onClick={handleLogScannedProduct}
                className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Add to {mealLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
