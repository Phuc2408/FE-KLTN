interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    loading?: boolean;
    children: React.ReactNode;
}

export const Button = ({ loading, children, ...props }: ButtonProps) => (
    <button
        {...props}
        disabled={loading || props.disabled}
        className="w-full py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 disabled:opacity-60 flex justify-center items-center gap-2"
    >
        {loading && <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
        {children}
    </button>
);