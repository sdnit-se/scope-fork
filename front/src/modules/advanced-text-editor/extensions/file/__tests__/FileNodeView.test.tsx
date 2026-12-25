import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type NodeViewProps } from '@tiptap/react';

import { FileNodeView } from '@/advanced-text-editor/extensions/file/FileNodeView';

it('takes the same file once more after it did not arrive', async () => {
  const onFileUpload = jest.fn(async () => {
    throw new Error('The line is gone');
  });
  const { container } = render(
    <FileNodeView
      {...({
        node: { attrs: { url: '' } },
        editor: { isEditable: true, extensionStorage: { upload: { onFileUpload } } },
        getPos: () => 0,
      } as unknown as NodeViewProps)}
    />,
  );
  const input = container.querySelector('input') as HTMLInputElement;
  const file = new File(['x'], 'offert.pdf');
  await userEvent.upload(input, file);
  await waitFor(() => expect(onFileUpload).toHaveBeenCalledTimes(1));
  await userEvent.upload(input, file);
  await waitFor(() => expect(onFileUpload).toHaveBeenCalledTimes(2));
});
