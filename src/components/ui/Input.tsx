interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    icon?: React.ComponentType;
    error?: string;
}

export const Input = ({ label, icon: Icon, error, ...props }: InputProps) => (
    <div className="space-y-1">
        {label && <label className="text-sm font-medium text-gray-700">{label}</label>}
        <div className="relative">
            {Icon && (
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
                    <Icon />
                </span>
            )}
            <input
                {...props}
                className={`w-full ${Icon ? 'pl-10' : 'pl-3'} pr-3 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none`}
            />

        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
);