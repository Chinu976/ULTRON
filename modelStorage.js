export const MIN_MODEL_SIZE_BYTES = 400 * 1024 * 1024;

export function isUsableModelFile(info, minimumSizeBytes = 1) {
  return Boolean(info?.exists && Number.isFinite(info.size) && info.size >= minimumSizeBytes);
}

export function getDownloadProgress(event) {
  const expected = Number(event?.totalBytesExpectedToWrite) || 0;
  const written = Number(event?.totalBytesWritten) || 0;
  if (expected <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((written / expected) * 100)));
}

export async function downloadModelFile({
  fileSystem,
  url,
  destinationPath,
  minimumSizeBytes = 1,
  onProgress = () => {},
}) {
  const temporaryPath = destinationPath + '.download';

  let expectedBytes = 0;
  try {
    const existing = await fileSystem.getInfoAsync(destinationPath);
    if (isUsableModelFile(existing, minimumSizeBytes)) return destinationPath;
    if (existing?.exists) {
      await fileSystem.deleteAsync(destinationPath, { idempotent: true });
    }

    const temporary = await fileSystem.getInfoAsync(temporaryPath);
    if (temporary?.exists) {
      await fileSystem.deleteAsync(temporaryPath, { idempotent: true });
    }

    const task = fileSystem.createDownloadResumable(
      url,
      temporaryPath,
      {},
      (event) => {
        const expected = Number(event?.totalBytesExpectedToWrite) || 0;
        if (expected > 0) expectedBytes = expected;
        onProgress(getDownloadProgress(event));
      },
    );
    const result = await task.downloadAsync();
    const downloaded = await fileSystem.getInfoAsync(temporaryPath);

    if (!result?.uri || !isUsableModelFile(downloaded, minimumSizeBytes) || (expectedBytes > 0 && downloaded.size < expectedBytes)) {
      throw new Error('ডাউনলোড সম্পূর্ণ হয়নি বা ফাইলটি খালি');
    }

    await fileSystem.moveAsync({ from: temporaryPath, to: destinationPath });
    return destinationPath;
  } catch (error) {
    try {
      const temporary = await fileSystem.getInfoAsync(temporaryPath);
      if (temporary?.exists) {
        await fileSystem.deleteAsync(temporaryPath, { idempotent: true });
      }
    } catch {
      // Preserve the original download error.
    }
    throw error;
  }
}

export function createSingleFlight() {
  let activePromise = null;
  return async (operation) => {
    if (activePromise) return activePromise;
    const currentPromise = Promise.resolve().then(operation);
    activePromise = currentPromise;
    try {
      return await currentPromise;
    } finally {
      if (activePromise === currentPromise) activePromise = null;
    }
  };
}
