import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FileText, Upload, Shield, Camera, X } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/Button';
import { useNotificationStore } from '@/store/notificationStore';
import { toast } from 'react-hot-toast';
import { useValidatorStore } from '@/store/validatorStore';
import { useAuthStore } from '@/store/authStore';
import { API_BASE_URL } from '@/utils/apiBase';

interface FormData {
  title: string;
  description: string;
  category: string;
  price: string;
  currency: 'USDT' | 'ETH';
  images: File[];
  documents: File[];
  validatorId: string;
}

interface CreatedAssetResponse {
  id?: string;
  title?: string;
  owner?: {
    id?: string;
    name?: string;
  };
  ownerId?: string;
}

interface SubmissionResult {
  status: number;
  message: string;
  asset?: CreatedAssetResponse;
}

const initialFormData: FormData = {
  title: '',
  description: '',
  category: '',
  price: '',
  currency: 'USDT',
  images: [],
  documents: [],
  validatorId: '',
};

export default function TokenizePage() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<SubmissionResult | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  const { addNotification } = useNotificationStore();
  const { validators, fetchValidators } = useValidatorStore();
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    fetchValidators();
  }, [fetchValidators]);

  const {
    getRootProps: getImageRootProps,
    getInputProps: getImageInputProps,
  } = useDropzone({
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png'],
    },
    onDrop: (acceptedFiles) => {
      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, ...acceptedFiles],
      }));
      setSubmissionResult(null);
      setSubmissionError(null);
    },
  });

  const {
    getRootProps: getDocumentRootProps,
    getInputProps: getDocumentInputProps,
  } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'image/*': ['.jpeg', '.jpg', '.png'],
    },
    onDrop: (acceptedFiles) => {
      setFormData((prev) => ({
        ...prev,
        documents: [...prev.documents, ...acceptedFiles],
      }));
    },
  });

  const handleSubmit = async () => {
    setSubmissionResult(null);
    setSubmissionError(null);

    const price = Number(formData.price);

    if (
      formData.title.trim().length < 3 ||
      formData.description.trim().length < 10 ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      const message = 'Enter a title (at least 3 characters), description (at least 10 characters), and a valid price greater than zero.';
      setSubmissionError(message);
      toast.error(message);
      return;
    }

    setSubmitting(true);
    toast.loading('Submitting asset to the RWAHub API...', { id: 'asset-submit' });

    try {
      // Ownership is deliberately omitted from the request body.
      // The backend derives owner and ownerId from the verified JWT.
      const imageUrl = formData.images[0]
        ? URL.createObjectURL(formData.images[0])
        : '';

      const response = await fetch(`${API_BASE_URL}/assets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: formData.title.trim(),
          description: formData.description.trim(),
          category: formData.category || 'other',
          imageUrl,
          price: {
            amount: price,
            currency: formData.currency,
          },
          listingType: 'fixed',
        }),
      });

      const responseData = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          responseData.error ||
          (response.status === 401
            ? '401 Unauthorized: Sign in with your account before creating an asset.'
            : `Asset creation failed with status ${response.status}.`);

        if (response.status === 401) {
          setSubmissionResult({
            status: 401,
            message,
          });
          toast.error('401 Unauthorized: Sign in to create an asset.', {
            id: 'asset-submit',
          });
        } else {
          setSubmissionError(message);
          toast.error(message, { id: 'asset-submit' });
        }

        addNotification({
          type: 'error',
          title: response.status === 401 ? 'Authentication Required' : 'Submission Failed',
          message,
        });
        return;
      }

      const asset = responseData.asset as CreatedAssetResponse | undefined;
      const successMessage = responseData.message || 'Asset created successfully.';

      setSubmissionResult({
        status: response.status,
        message: successMessage,
        asset,
      });

      toast.success('201 Created: Asset submitted successfully.', {
        id: 'asset-submit',
      });

      addNotification({
        type: 'success',
        title: 'Asset Submitted',
        message: 'Your asset was created by the backend and is pending validation.',
      });
    } catch (error) {
      console.error('Asset API submission error:', error);
      const message = 'Could not reach the RWAHub API. Make sure the backend server is running.';
      setSubmissionError(message);
      toast.error(message, { id: 'asset-submit' });

      addNotification({
        type: 'error',
        title: 'API Connection Failed',
        message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { number: 1, title: 'Asset Details', icon: FileText },
    { number: 2, title: 'Upload Documents', icon: Upload },
    { number: 3, title: 'Select Validator', icon: Shield },
  ];

  return (
    <div className="container py-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-3">Tokenize Your Asset</h1>
        <p className="mb-8 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
          Asset submissions are sent to the RWAHub backend API. Sign in to receive a JWT
          and create an asset. Guest submissions are intentionally rejected with HTTP 401.
          Asset ownership is assigned by the server from the authenticated identity.
        </p>

        {/* Progress Steps */}
        <div className="flex justify-between mb-12">
          {steps.map((s, i) => (
            <div key={s.number} className="flex items-center">
              <div className={`flex flex-col items-center ${
                i < steps.length - 1 ? 'flex-1' : ''
              }`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  step >= s.number ? 'bg-primary-600 text-white' : 'bg-neutral-200'
                }`}>
                  <s.icon size={20} />
                </div>
                <span className="text-sm mt-2">{s.title}</span>
              </div>
              {i < steps.length - 1 && (
                <div className={`h-0.5 w-full mx-4 ${
                  step > s.number ? 'bg-primary-600' : 'bg-neutral-200'
                }`} />
              )}
            </div>
          ))}
        </div>

        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="bg-white rounded-lg shadow-sm border border-neutral-200 p-6"
        >
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Asset Details</h2>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  Asset Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="input"
                  placeholder="e.g., Rolex Daytona 2023"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  Category
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="input"
                >
                  <option value="">Select a category</option>
                  <option value="watches">Watches</option>
                  <option value="art">Art</option>
                  <option value="collectibles">Collectibles</option>
                  <option value="jewelry">Jewelry</option>
                  <option value="real-estate">Real Estate</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input min-h-[100px]"
                  placeholder="Provide a detailed description of your asset"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    Price
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="input"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value as 'USDT' | 'ETH' })}
                    className="input"
                  >
                    <option value="USDT">USDT</option>
                    <option value="ETH">ETH</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Upload Documents</h2>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Asset Images
                </label>
                <div
                  {...getImageRootProps()}
                  className="border-2 border-dashed border-neutral-300 rounded-lg p-6 text-center hover:border-primary-500 transition-colors cursor-pointer"
                >
                  <input {...getImageInputProps()} />
                  <Camera className="mx-auto h-12 w-12 text-neutral-400" />
                  <p className="mt-2 text-sm text-neutral-600">
                    Drag & drop images here, or click to select files
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Supported formats: JPG, PNG. Max file size: 10MB
                  </p>
                </div>
                {formData.images.length > 0 && (
                  <div className="mt-4 grid grid-cols-4 gap-4">
                    {formData.images.map((file, index) => (
                      <div key={index} className="relative">
                        <img
                          src={URL.createObjectURL(file)}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-24 object-cover rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, i) => i !== index),
                            }));
                          }}
                          className="absolute -top-2 -right-2 p-1 bg-white rounded-full shadow-md hover:bg-neutral-100"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">
                  Supporting Documents
                </label>
                <div
                  {...getDocumentRootProps()}
                  className="border-2 border-dashed border-neutral-300 rounded-lg p-6 text-center hover:border-primary-500 transition-colors cursor-pointer"
                >
                  <input {...getDocumentInputProps()} />
                  <Upload className="mx-auto h-12 w-12 text-neutral-400" />
                  <p className="mt-2 text-sm text-neutral-600">
                    Upload certificates, authenticity documents, or any other relevant files
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Supported formats: PDF, JPG, PNG. Max file size: 10MB
                  </p>
                </div>
                {formData.documents.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {formData.documents.map((file, index) => (
                      <li key={index} className="flex items-center justify-between bg-neutral-50 p-2 rounded-lg">
                        <span className="text-sm truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({
                              ...prev,
                              documents: prev.documents.filter((_, i) => i !== index),
                            }));
                          }}
                          className="p-1 hover:bg-neutral-200 rounded-full"
                        >
                          <X size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">Select Validator</h2>
              <p className="text-neutral-600">
                Choose a validator who specializes in your asset category. The asset will
                be submitted to the backend for validation.
              </p>

              <div className="space-y-4">
                {validators
                  .filter((validator) =>
                    !formData.category || validator.expertise.includes(formData.category as any)
                  )
                  .map((validator) => (
                    <div
                      key={validator.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                        formData.validatorId === validator.id
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-neutral-200 hover:border-primary-300'
                      }`}
                      onClick={() => setFormData({ ...formData, validatorId: validator.id })}
                    >
                      <div className="flex items-center space-x-4">
                        <img
                          src={validator.avatar}
                          alt={validator.name}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                        <div>
                          <h3 className="font-medium">{validator.name}</h3>
                          <p className="text-sm text-neutral-600">
                            {validator.validationCount} validations • {validator.reputation} rating
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <div className="flex justify-between mt-8">
            {step > 1 && (
              <Button
                onClick={() => setStep(step - 1)}
                variant="outline"
                disabled={submitting}
              >
                Previous
              </Button>
            )}
            <Button
              onClick={() => step < 3 ? setStep(step + 1) : handleSubmit()}
              className="ml-auto"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : step === 3 ? 'Submit for Validation' : 'Next'}
            </Button>
          </div>
        </motion.div>

        {submissionResult && (
          <div
            className={`mt-6 rounded-lg border p-5 ${
              submissionResult.status === 201
                ? 'border-green-200 bg-green-50 text-green-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
            role="status"
            aria-live="polite"
          >
            <p className="font-semibold">
              HTTP {submissionResult.status} {submissionResult.status === 201 ? 'Created' : 'Unauthorized'}
            </p>
            <p className="mt-1 text-sm">{submissionResult.message}</p>

            {submissionResult.status === 401 && (
              <p className="mt-2 text-sm">
                This is expected for guest requests. Sign in using the demo account, then
                submit the asset again.
              </p>
            )}

            {submissionResult.status === 201 && submissionResult.asset && (
              <div className="mt-3 border-t border-current/20 pt-3 text-sm">
                <p><strong>Asset:</strong> {submissionResult.asset.title || formData.title}</p>
                <p><strong>Server-assigned owner:</strong> {submissionResult.asset.owner?.name || 'Authenticated user'}</p>
                <p><strong>Owner ID:</strong> {submissionResult.asset.ownerId || submissionResult.asset.owner?.id || 'Returned by API'}</p>
              </div>
            )}
          </div>
        )}

        {submissionError && (
          <div
            className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            role="alert"
          >
            {submissionError}
          </div>
        )}
      </div>
    </div>
  );
}
