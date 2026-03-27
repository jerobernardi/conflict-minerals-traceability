"use client";

/**
 * web/src/components/certificates/IssueCertificateForm.tsx
 *
 * Multi-step certificate issuance form for Certifier actors.
 *
 * Submit sequence:
 *   1. hashFile(pdfFile)            → documentHash  (browser Web Crypto)
 *   2. POST /api/upload             → { cid, documentHash }
 *   3. issueCertificate() on-chain  → ContractTransactionReceipt
 *   4. Wait for tx confirmation
 *   5. Call onSuccess()
 *
 * Progress is shown to the user at each step.
 * If any step fails, the specific failing step is surfaced in an error alert.
 *
 * Form validation: react-hook-form + zod (DECISION 2)
 * Toasts: sonner (DECISION 1)
 */

import { useState, useRef } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Upload, FileText, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { ethers } from "ethers";
import { useWallet } from "@/hooks/useWallet";
import { hashFile } from "@/lib/hash";
import { issueCertificate } from "@/lib/contract";
import { INDUSTRIAL_TRACEABILITY_ABI } from "@/contracts/abi";
import type { IssueCertificateFormProps } from "@/types";

// ---------------------------------------------------------------------------
// CertificateType options
// Numeric values match the Solidity enum (DECISION 7: numeric literals, no const enum)
// ---------------------------------------------------------------------------

const CERTIFICATE_TYPE_OPTIONS = [
  { value: "0", label: "Origin" },
  { value: "1", label: "Quality" },
  { value: "2", label: "Sustainability" },
  { value: "3", label: "ISO 9001" },
  { value: "4", label: "ISO 14001" },
  { value: "5", label: "RMI" },
  { value: "6", label: "ITSCI" },
  { value: "7", label: "Conflict Free" },
] as const;

// ---------------------------------------------------------------------------
// Submit progress states
// ---------------------------------------------------------------------------

type SubmitStep =
  | "hashing"
  | "uploading"
  | "signing"
  | "confirming"
  | "done";

const STEP_LABELS: Record<SubmitStep, string> = {
  hashing:    "Computing document hash…",
  uploading:  "Uploading PDF to IPFS…",
  signing:    "Waiting for wallet signature…",
  confirming: "Confirming transaction…",
  done:       "Certificate issued!",
};

// ---------------------------------------------------------------------------
// Zod schema (file validated separately via useState)
// ---------------------------------------------------------------------------

const schema = z.object({
  certificateType: z.string().min(1, "Certificate type is required"),
  issuer: z.string().min(2, "Issuer name must be at least 2 characters"),
  expiryDate: z
    .string()
    .min(1, "Expiry date is required")
    .refine((v) => {
      const d = new Date(v);
      return !isNaN(d.getTime()) && d > new Date();
    }, "Expiry date must be in the future"),
});

type FormValues = z.infer<typeof schema>;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function IssueCertificateForm({
  materialId,
  onSuccess,
}: IssueCertificateFormProps) {
  const { signer } = useWallet();

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitStep, setSubmitStep] = useState<SubmitStep | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      certificateType: "",
      issuer: "",
      expiryDate: "",
    },
  });

  // Handle file selection
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setFileError(null);
    if (!file) {
      setPdfFile(null);
      return;
    }
    if (file.type !== "application/pdf") {
      setFileError("Only PDF files are accepted (.pdf)");
      setPdfFile(null);
      e.target.value = "";
      return;
    }
    setPdfFile(file);
  }

  // Main submit handler
  const onSubmit = handleSubmit(async (values: FormValues) => {
    if (!pdfFile) {
      setFileError("A PDF document is required");
      return;
    }
    if (!signer) {
      setSubmitError("Wallet not connected. Please connect MetaMask first.");
      return;
    }

    setSubmitError(null);

    try {
      // ------------------------------------------------------------------
      // STEP 1: Hash the PDF in the browser
      // ------------------------------------------------------------------
      setSubmitStep("hashing");
      const documentHash = await hashFile(pdfFile);

      // ------------------------------------------------------------------
      // STEP 2: Upload PDF to IPFS via /api/upload
      // ------------------------------------------------------------------
      setSubmitStep("uploading");

      const formData = new FormData();
      formData.append("file", pdfFile);

      const uploadResponse = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const uploadJson = (await uploadResponse.json()) as {
        data: { cid: string; documentHash: string } | null;
        error: string | null;
      };

      if (!uploadResponse.ok || !uploadJson.data) {
        throw new Error(
          `IPFS upload failed: ${uploadJson.error ?? "Unknown error"}`
        );
      }

      const ipfsCID = uploadJson.data.cid;

      // ------------------------------------------------------------------
      // STEP 3: Send on-chain transaction
      // ------------------------------------------------------------------
      setSubmitStep("signing");

      const certType = parseInt(values.certificateType, 10);

      // Convert expiry date string to Unix timestamp (seconds)
      const expiryTimestamp = BigInt(
        Math.floor(new Date(values.expiryDate).getTime() / 1000)
      );

      // ------------------------------------------------------------------
      // STEP 4: Wait for confirmation
      // ------------------------------------------------------------------
      setSubmitStep("confirming");

      const receipt = await issueCertificate(
        signer,
        materialId,
        certType,
        values.issuer,
        documentHash,
        ipfsCID,
        expiryTimestamp
      );

      // ------------------------------------------------------------------
      // STEP 5: Extract certificateId from CertificateIssued event logs
      // ------------------------------------------------------------------
      let certificateId: string | undefined;
      try {
        const iface = new ethers.Interface(INDUSTRIAL_TRACEABILITY_ABI);
        for (const log of receipt.logs) {
          const parsed = iface.parseLog({
            topics: log.topics as string[],
            data: log.data,
          });
          if (parsed?.name === "CertificateIssued") {
            // CertificateIssued(uint256 indexed certificateId, uint256 indexed materialId, uint8 certType, address issuer)
            certificateId = parsed.args[0]?.toString();
            break;
          }
        }
      } catch {
        // Non-critical — certificateId is optional
      }

      setSubmitStep("done");
      toast.success("Certificate issued successfully!");

      // Reset form
      reset();
      setPdfFile(null);
      setFileError(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      onSuccess(certificateId);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Certificate issuance failed";
      setSubmitError(`Failed at step "${submitStep ?? "unknown"}": ${message}`);
      toast.error("Certificate issuance failed");
    } finally {
      setSubmitStep(null);
    }
  });

  const isSubmitting = submitStep !== null && submitStep !== "done";

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {/* Progress indicator */}
      {submitStep && (
        <div className="flex items-center gap-2 rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-700 border border-blue-200">
          {submitStep === "done" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          )}
          <span>{STEP_LABELS[submitStep]}</span>
        </div>
      )}

      {/* Error alert */}
      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      <Separator />

      {/* Certificate type */}
      <div className="space-y-1.5">
        <Label htmlFor="certificateType">Certificate Type</Label>
        <Controller
          name="certificateType"
          control={control}
          render={({ field }) => (
            <Select
              value={field.value || null}
              disabled={isSubmitting}
              onValueChange={(v) => {
                field.onChange(v ?? "");
              }}
            >
              <SelectTrigger id="certificateType" className="w-full">
                <SelectValue placeholder="Select certificate type…" />
              </SelectTrigger>
              <SelectContent>
                {CERTIFICATE_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.certificateType && (
          <p className="text-xs text-red-600">{errors.certificateType.message}</p>
        )}
      </div>

      {/* Issuer */}
      <div className="space-y-1.5">
        <Label htmlFor="issuer">Issuing Organisation</Label>
        <Input
          id="issuer"
          placeholder="e.g. Responsible Minerals Initiative"
          disabled={isSubmitting}
          {...register("issuer")}
        />
        {errors.issuer && (
          <p className="text-xs text-red-600">{errors.issuer.message}</p>
        )}
      </div>

      {/* Expiry date */}
      <div className="space-y-1.5">
        <Label htmlFor="expiryDate">Expiry Date</Label>
        <Input
          id="expiryDate"
          type="date"
          disabled={isSubmitting}
          {...register("expiryDate")}
        />
        {errors.expiryDate && (
          <p className="text-xs text-red-600">{errors.expiryDate.message}</p>
        )}
      </div>

      {/* PDF file */}
      <div className="space-y-1.5">
        <Label htmlFor="pdfFile">Certificate Document (PDF)</Label>
        <div className="flex items-center gap-3">
          <Input
            id="pdfFile"
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            disabled={isSubmitting}
            onChange={handleFileChange}
            className="cursor-pointer"
          />
          {pdfFile && (
            <div className="flex items-center gap-1.5 text-xs text-green-700 shrink-0">
              <FileText className="h-3.5 w-3.5" />
              <span className="max-w-[120px] truncate">{pdfFile.name}</span>
            </div>
          )}
        </div>
        {fileError && (
          <p className="text-xs text-red-600">{fileError}</p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isSubmitting || !signer}
        className="w-full"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {STEP_LABELS[submitStep!]}
          </>
        ) : (
          <>
            <Upload className="mr-2 h-4 w-4" />
            Issue Certificate
          </>
        )}
      </Button>

      {!signer && (
        <p className="text-center text-xs text-muted-foreground">
          Connect your wallet to issue certificates.
        </p>
      )}
    </form>
  );
}
