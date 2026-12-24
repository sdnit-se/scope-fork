import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker.js?worker';

// One for every editor on the page. JSON is all that anybody writes in one.
window.MonacoEnvironment = {
  getWorker: (_id, label) =>
    label === 'json' ? new JsonWorker() : new EditorWorker(),
};
