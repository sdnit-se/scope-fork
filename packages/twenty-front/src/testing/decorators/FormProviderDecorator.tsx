import { type Decorator } from '@storybook/react-vite';
import { FormProvider, useForm } from 'react-hook-form';

export const FormProviderDecorator: Decorator = (Story) => {
  const formConfig = useForm();

  return (
    <FormProvider {...formConfig}>
      <Story />
    </FormProvider>
  );
};
