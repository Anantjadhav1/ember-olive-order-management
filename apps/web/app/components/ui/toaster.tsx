import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** Toast host, styled to match the brand. Toasts are announced via an aria-live region. */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      offset={20}
      toastOptions={{
        classNames: {
          toast:
            'group !rounded-2xl !border !border-sand-300 !bg-paper !text-charcoal-950 !shadow-lift !font-sans',
          title: '!font-semibold',
          description: '!text-charcoal-600',
          actionButton: '!rounded-full !bg-charcoal-950 !text-ivory !font-semibold',
          cancelButton: '!rounded-full !bg-sand !text-charcoal-950',
          success: '[&_[data-icon]]:!text-olive-500',
          error: '[&_[data-icon]]:!text-destructive',
        },
      }}
      {...props}
    />
  );
}
