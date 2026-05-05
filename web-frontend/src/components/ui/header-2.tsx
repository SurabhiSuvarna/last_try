import { ShieldCheck } from 'lucide-react';
import React from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MenuToggleIcon } from '@/components/ui/menu-toggle-icon';
import { useScroll } from '@/components/ui/use-scroll';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ChevronDown } from 'lucide-react';

export type NavItem = {
    label: string;
    href?: string;
    children?: { label: string; href: string }[];
};

export function Header({ links = [], actionButtons }: { links?: NavItem[], actionButtons?: React.ReactNode }) {
    const [open, setOpen] = React.useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const scrolled = useScroll(10);
    const isAuthPage = location.pathname === '/signin' || location.pathname === '/signup';

    React.useEffect(() => {
        if (open) {
            // Disable scroll
            document.body.style.overflow = 'hidden';
        } else {
            // Re-enable scroll
            document.body.style.overflow = '';
        }

        return () => {
            document.body.style.overflow = '';
        };
    }, [open]);

    return (
        <header
            className={cn(
                'sticky top-8 mt-8 z-50 mx-auto w-[calc(100%-2rem)] max-w-7xl rounded-2xl border border-white/10 transition-all ease-out duration-300',
                {
                    'bg-background/80 supports-[backdrop-filter]:bg-background/40 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.12)]':
                        scrolled && !open,
                    'bg-background/95 supports-[backdrop-filter]:bg-background/60 backdrop-blur-xl': open,
                    'bg-transparent': !scrolled && !open,
                },
            )}
        >
            <nav
                className={cn(
                    'mx-auto flex h-14 w-full items-center justify-between px-4 transition-all ease-out',
                )}
            >
                <Link to="/" className="flex items-center gap-2">
                    <ShieldCheck className="size-6 text-primary" />
                    <span className="font-bold text-lg">Certisure</span>
                </Link>
                <div className="hidden items-center gap-2 md:flex">
                    {links.map((link, i) => {
                        if (link.children && link.children.length > 0) {
                            return (
                                <DropdownMenu key={i}>
                                    <DropdownMenuTrigger className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), "gap-1")}>
                                        {link.label}
                                        <ChevronDown className="h-3 w-3 opacity-50" />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start" className="w-48">
                                        {link.children.map((child, j) => (
                                            <DropdownMenuItem key={j} asChild>
                                                <Link to={child.href} className="w-full cursor-pointer">
                                                    {child.label}
                                                </Link>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            );
                        }
                        return (
                            <Link key={i} className={buttonVariants({ variant: 'ghost', size: 'sm' })} to={link.href || '#'}>
                                {link.label}
                            </Link>
                        );
                    })}
                    {!isAuthPage && (
                        <div className="flex items-center gap-2 ml-4">
                            {actionButtons ? actionButtons : (
                                <>
                                    <Button variant="outline" size="sm" onClick={() => navigate('/signin')} className="rounded-full bg-background/50 backdrop-blur-md">Sign In</Button>
                                    <Button size="sm" onClick={() => navigate('/signup')} className="rounded-full shadow-md shadow-primary/20">Get Started</Button>
                                </>
                            )}
                        </div>
                    )}
                </div>
                <Button size="icon" variant="ghost" onClick={() => setOpen(!open)} className="md:hidden">
                    <MenuToggleIcon open={open} className="size-5" duration={300} />
                </Button>
            </nav>

            <div
                className={cn(
                    'bg-background/95 supports-[backdrop-filter]:bg-background/50 backdrop-blur-xl fixed top-[6.25rem] right-4 left-4 z-50 flex flex-col overflow-y-auto rounded-2xl border border-white/10 md:hidden shadow-2xl origin-top transition-all duration-300',
                    open ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-0 pointer-events-none',
                )}
            >
                <div
                    data-slot={open ? 'open' : 'closed'}
                    className={cn(
                        'data-[slot=open]:animate-in data-[slot=open]:zoom-in-95 data-[slot=closed]:animate-out data-[slot=closed]:zoom-out-95 ease-out',
                        'flex h-full w-full flex-col justify-start gap-y-6 p-6',
                    )}
                >
                    <div className="grid gap-y-2">
                        {links.map((link) => {
                            if (link.children && link.children.length > 0) {
                                return (
                                    <div key={link.label} className="grid gap-1">
                                        <div className="px-4 py-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">{link.label}</div>
                                        {link.children.map(child => (
                                            <Link
                                                key={child.label}
                                                className={buttonVariants({
                                                    variant: 'ghost',
                                                    className: 'justify-start text-base h-10 pl-6',
                                                })}
                                                to={child.href}
                                                onClick={() => setOpen(false)}
                                            >
                                                {child.label}
                                            </Link>
                                        ))}
                                    </div>
                                );
                            }
                            return (
                                <Link
                                    key={link.label}
                                    className={buttonVariants({
                                        variant: 'ghost',
                                        className: 'justify-start text-base h-10 font-medium',
                                    })}
                                    to={link.href || '#'}
                                    onClick={() => setOpen(false)}
                                >
                                    {link.label}
                                </Link>
                            );
                        })}
                    </div>
                    <div className="flex flex-col gap-3 mt-auto mb-6">
                        {!isAuthPage && (actionButtons ? actionButtons : (
                            <>
                                <Button variant="outline" className="w-full justify-center h-12 rounded-full bg-background/50 backdrop-blur-md border-white/10" onClick={() => { setOpen(false); navigate('/signin'); }}>
                                    Sign In
                                </Button>
                                <Button className="w-full justify-center h-12 rounded-full shadow-md shadow-primary/20" onClick={() => { setOpen(false); navigate('/signup'); }}>
                                    Get Started
                                </Button>
                            </>
                        ))}
                    </div>
                </div>
            </div>
        </header>
    );
}
