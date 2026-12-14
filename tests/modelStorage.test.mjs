import test from 'node:test';
import assert from 'node:assert/strict';
import { createSingleFlight, downloadModelFile, getDownloadProgress, isUsableModelFile, MIN_MODEL_SIZE_BYTES } from '../modelStorage.js';

test('rejects missing and empty model files', () => {
  assert.equal(isUsableModelFile({ exists: false, size: 100 }), false);
  assert.equal(isUsableModelFile({ exists: true, size: 0 }), false);
  assert.equal(isUsableModelFile(null), false);
});

test('accepts an existing non-empty model file', () => {
  assert.equal(isUsableModelFile({ exists: true, size: 1024 }), true);
});

test('clamps download progress to a valid percentage', () => {
  assert.equal(getDownloadProgress({ totalBytesExpectedToWrite: 200, totalBytesWritten: 50 }), 25);
  assert.equal(getDownloadProgress({ totalBytesExpectedToWrite: 0, totalBytesWritten: 50 }), 0);
  assert.equal(getDownloadProgress({ totalBytesExpectedToWrite: 100, totalBytesWritten: 120 }), 100);
});

test('downloads to a temporary file and promotes it only after completion', async () => {
  const files = new Map();
  let moved = false;
  const fileSystem = {
    getInfoAsync: async (path) => files.has(path)
      ? { exists: true, size: files.get(path).length }
      : { exists: false, size: 0 },
    deleteAsync: async (path) => { files.delete(path); },
    moveAsync: async ({ from, to }) => {
      files.set(to, files.get(from));
      files.delete(from);
      moved = true;
    },
    createDownloadResumable: (url, path, options, progress) => ({
      downloadAsync: async () => {
        assert.equal(path, '/models/model.gguf.download');
        progress({ totalBytesExpectedToWrite: 100, totalBytesWritten: 100 });
        files.set(path, 'x'.repeat(100));
        return { uri: path };
      },
    }),
  };
  const result = await downloadModelFile({
    fileSystem,
    url: 'https://example.test/model.gguf',
    destinationPath: '/models/model.gguf',
  });
  assert.equal(result, '/models/model.gguf');
  assert.equal(moved, true);
  assert.equal(files.has('/models/model.gguf'), true);
  assert.equal(files.has('/models/model.gguf.download'), false);
});

test('removes an incomplete temporary download when download fails', async () => {
  const files = new Map([['/models/model.gguf.download', 'partial']]);
  const fileSystem = {
    getInfoAsync: async (path) => files.has(path)
      ? { exists: true, size: files.get(path).length }
      : { exists: false, size: 0 },
    deleteAsync: async (path) => { files.delete(path); },
    createDownloadResumable: () => ({
      downloadAsync: async () => {
        files.set('/models/model.gguf.download', 'partial');
        throw new Error('network interrupted');
      },
    }),
  };
  await assert.rejects(
    downloadModelFile({
      fileSystem,
      url: 'https://example.test/model.gguf',
      destinationPath: '/models/model.gguf',
    }),
    /network interrupted/,
  );
  assert.equal(files.has('/models/model.gguf.download'), false);
});

test('rejects a truncated download whose byte count is below the server total', async () => {
  const files = new Map();
  const fileSystem = {
    getInfoAsync: async (path) => files.has(path)
      ? { exists: true, size: files.get(path).length }
      : { exists: false, size: 0 },
    deleteAsync: async (path) => { files.delete(path); },
    createDownloadResumable: (url, path, options, progress) => ({
      downloadAsync: async () => {
        progress({ totalBytesExpectedToWrite: 100, totalBytesWritten: 10 });
        files.set(path, '0123456789');
        return { uri: path };
      },
    }),
  };
  await assert.rejects(
    downloadModelFile({
      fileSystem,
      url: 'https://example.test/model.gguf',
      destinationPath: '/models/model.gguf',
    }),
    /ডাউনলোড সম্পূর্ণ হয়নি/,
  );
  assert.equal(files.has('/models/model.gguf'), false);
  assert.equal(files.has('/models/model.gguf.download'), false);
});

test('rejects a legacy model file smaller than the expected model size', () => {
  assert.equal(isUsableModelFile({ exists: true, size: MIN_MODEL_SIZE_BYTES - 1 }, MIN_MODEL_SIZE_BYTES), false);
  assert.equal(isUsableModelFile({ exists: true, size: MIN_MODEL_SIZE_BYTES }, MIN_MODEL_SIZE_BYTES), true);
});

test('runs concurrent model initialization requests only once', async () => {
  const runOnce = createSingleFlight();
  let calls = 0;
  let finish;
  const operation = () => {
    calls += 1;
    return new Promise((resolve) => { finish = resolve; });
  };
  const first = runOnce(operation);
  const second = runOnce(operation);
  await Promise.resolve();
  assert.equal(calls, 1);
  finish('model-ready');
  assert.deepEqual(await Promise.all([first, second]), ['model-ready', 'model-ready']);
  const third = await runOnce(async () => {
    calls += 1;
    return 'reloaded';
  });
  assert.equal(third, 'reloaded');
  assert.equal(calls, 2);
});
