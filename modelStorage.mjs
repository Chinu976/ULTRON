export function isUsableModelFile(info) {
  return Boolean(info?.exists && Number.isFinite(info.size) && info.size > 0);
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
  onProgress = () => {},
}) {
  const temporaryPath = destinationPath + '.download';

  let expectedBytes = 0;
  try {
    const existing = await fileSystem.getInfoAsync(destinationPath);
    if (isUsableModelFile(existing)) return destinationPath;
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

    if (!result?.uri || !isUsableModelFile(downloaded) || (expectedBytes > 0 && downloaded.size < expectedBytes)) {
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
