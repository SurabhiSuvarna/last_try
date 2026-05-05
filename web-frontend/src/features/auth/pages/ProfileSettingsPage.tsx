import { useState } from "react";
import { useAuthSession } from "@/features/auth/hooks/useAuthSession";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { AlertTriangle, Loader2 } from "lucide-react";

export default function ProfileSettingsPage() {
    const { user } = useAuthSession();
    const { updateProfile, deleteAccount, logout } = useAuth();

    const [fullName, setFullName] = useState(user?.full_name || "");
    const [isUpdating, setIsUpdating] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [updateMessage, setUpdateMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsUpdating(true);
        setUpdateMessage(null);

        const success = await updateProfile({ full_name: fullName });

        if (success) {
            setUpdateMessage({ type: 'success', text: 'Profile updated successfully.' });
        } else {
            setUpdateMessage({ type: 'error', text: 'Failed to update profile.' });
        }
        setIsUpdating(false);
    };

    const handleDeleteAccount = async () => {
        if (!window.confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
            return;
        }

        setIsDeleting(true);
        const success = await deleteAccount();
        if (success) {
            // User is logged out and redirected automatically by useAuth logic or AuthGuard
            window.location.href = "/";
        } else {
            setUpdateMessage({ type: 'error', text: 'Failed to delete account.' });
            setIsDeleting(false);
        }
    };

    return (
        <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 relative z-10">
            <div>
                <h1 className="text-4xl font-extrabold tracking-tight text-white">Account Settings</h1>
                <p className="text-muted-foreground text-lg mt-2">Manage your profile information and account security.</p>
            </div>

            <Card variant="glass" className="shadow-2xl border-white/10">
                <CardHeader>
                    <CardTitle className="text-xl text-white">Profile Details</CardTitle>
                    <CardDescription>Update your personal information associated with your account.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleUpdateProfile} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="fullName">Full Name</Label>
                            <Input
                                id="fullName"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Enter your full name"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="email">Email Address</Label>
                            <Input
                                id="email"
                                value={user?.email || "No email connected"}
                                disabled
                                readOnly
                                className="bg-muted text-muted-foreground"
                            />
                            <p className="text-xs text-muted-foreground">Email addresses cannot be changed currently.</p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="role">Account Role</Label>
                            <Input
                                id="role"
                                value={user?.role || "UNKNOWN"}
                                disabled
                                readOnly
                                className="bg-muted text-muted-foreground capitalize"
                            />
                        </div>

                        {updateMessage && (
                            <p className={`text-sm ${updateMessage.type === 'success' ? 'text-success' : 'text-destructive'}`}>
                                {updateMessage.text}
                            </p>
                        )}

                        <Button type="submit" disabled={isUpdating}>
                            {isUpdating ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...</> : "Save Changes"}
                        </Button>
                    </form>
                </CardContent>
            </Card>

            <Card variant="glass" className="border-destructive/30 bg-destructive/5 shadow-2xl">
                <CardHeader>
                    <CardTitle className="text-destructive flex items-center gap-2 text-xl">
                        <AlertTriangle className="h-6 w-6" />
                        Danger Zone
                    </CardTitle>
                    <CardDescription>Permanently delete your account and all associated data.</CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                        Once you delete your account, there is no going back. Please be certain.
                    </p>
                    <Button variant="destructive" onClick={handleDeleteAccount} disabled={isDeleting}>
                        {isDeleting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Deleting...</> : "Delete Account"}
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
