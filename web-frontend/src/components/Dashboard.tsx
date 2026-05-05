import { Link } from "react-router-dom";
import {
  FileText,
  CheckCircle,
  Clock,
  ArrowRight,
  Plus,
  Search,
  Activity
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function Dashboard() {
  // Mock data for the SaaS dashboard
  const stats = [
    { title: "Total Issued", value: "2,845", icon: FileText, change: "+12.5%" },
    { title: "Verifications (30d)", value: "12,490", icon: CheckCircle, change: "+8.2%" },
    { title: "Pending Approvals", value: "14", icon: Clock, change: "-2.4%" },
    { title: "System Status", value: "Healthy", icon: Activity, change: "100% Uptime" },
  ];

  const recentActivity = [
    { id: "CERT-9021", action: "Issued", recipient: "Alice Smith", date: "2 mins ago", status: "Success" },
    { id: "CERT-9020", action: "Verified", recipient: "Bob Johnson", date: "15 mins ago", status: "Success" },
    { id: "CERT-9019", action: "Issued", recipient: "Charlie Davis", date: "1 hr ago", status: "Success" },
    { id: "CERT-9018", action: "Revoked", recipient: "Diana Prince", date: "3 hrs ago", status: "Warning" },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between animate-fade-in">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white mb-2">Dashboard</h1>
          <p className="text-muted-foreground text-lg">Overview of your institution's certificate activity.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button size="lg" className="rounded-full shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all font-semibold" asChild>
            <Link to="/issue">
              <Plus className="mr-2 h-5 w-5" /> Issue Certificate
            </Link>
          </Button>
          <Button size="lg" variant="outline" className="rounded-full bg-background/50 backdrop-blur-sm" asChild>
            <Link to="/verify">
              <Search className="mr-2 h-5 w-5" /> Verify
            </Link>
          </Button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 animate-fade-in" style={{ animationDelay: "100ms" }}>
        {stats.map((stat, i) => (
          <Card key={i} variant="glass" className="hover:bg-white/5 transition-colors duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
              <stat.icon className="h-5 w-5 text-primary/70" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white tracking-tight">{stat.value}</div>
              <p className="text-xs text-muted-foreground mt-2 font-medium">
                <span className={stat.change.startsWith("+") ? "text-success bg-success/10 px-1.5 py-0.5 rounded mr-1" : stat.change.startsWith("-") ? "text-destructive bg-destructive/10 px-1.5 py-0.5 rounded mr-1" : "text-muted-foreground bg-muted/20 px-1.5 py-0.5 rounded mr-1"}>
                  {stat.change}
                </span>{" "}
                from last month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Activity Table */}
      <Card variant="gradient" className="animate-fade-in" style={{ animationDelay: "200ms" }}>
        <CardHeader className="flex flex-row items-center justify-between pb-6 border-b border-border/10">
          <div className="space-y-1.5">
            <CardTitle className="text-xl text-white">Recent Activity</CardTitle>
            <CardDescription className="text-base">Latest certificate events and verifications.</CardDescription>
          </div>
          <Button variant="ghost" size="sm" className="hover:bg-white/10 rounded-full" asChild>
            <Link to="/activity" className="gap-1">
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="rounded-xl border border-white/5 bg-background/20 backdrop-blur-sm overflow-hidden text-sm">
            <Table>
              <TableHeader className="bg-white/5 border-b border-white/5">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-semibold text-muted-foreground">Certificate ID</TableHead>
                  <TableHead className="font-semibold text-muted-foreground">Action</TableHead>
                  <TableHead className="font-semibold text-muted-foreground">Recipient</TableHead>
                  <TableHead className="font-semibold text-muted-foreground">Date</TableHead>
                  <TableHead className="text-right font-semibold text-muted-foreground">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentActivity.map((activity, i) => (
                  <TableRow key={i} className="border-border/5 hover:bg-white/5 transition-colors">
                    <TableCell className="font-medium text-white">{activity.id}</TableCell>
                    <TableCell className="text-slate-300">{activity.action}</TableCell>
                    <TableCell className="text-slate-300">{activity.recipient}</TableCell>
                    <TableCell className="text-muted-foreground">{activity.date}</TableCell>
                    <TableCell className="text-right">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium border ${activity.status === "Success" ? "bg-success/10 text-success border-success/20" : "bg-warning/10 text-warning border-warning/20"
                        }`}>
                        {activity.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
