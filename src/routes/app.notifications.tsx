import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, MessageSquareText } from "lucide-react";
import { EmptyState, PageHeader, StatusBadge } from "@/components/app/kit";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { markNotificationRead } from "@/lib/notifications.functions";

export const Route=createFileRoute("/app/notifications")({
  head:()=>({meta:[{title:"Notifications — Kaliza"},{name:"description",content:"Payment, campaign, balance and withdrawal updates."}]}),
  component:NotificationsPage,
});

function NotificationsPage(){
  const qc=useQueryClient();
  const notifications=useQuery({
    queryKey:["notifications"],
    queryFn:async()=>{
      const {data:auth}=await supabase.auth.getUser();
      if(!auth.user) throw new Error("Sign in to view notifications.");
      const {data,error}=await supabase.from("notifications").select("id,channel,category,title,body,status,created_at,read_at")
        .eq("user_id",auth.user.id).order("created_at",{ascending:false}).limit(100);
      if(error) throw new Error("Notifications could not be loaded.");
      return data??[];
    },
  });
  const markRead=useMutation({
    mutationFn:async(id:string)=>{
      const {data:session}=await supabase.auth.getSession();
      if(!session.session) throw new Error("Sign in again.");
      return markNotificationRead({data:{accessToken:session.session.access_token,notificationId:id}});
    },
    onSuccess:()=>qc.invalidateQueries({queryKey:["notifications"]}),
  });
  const unread=(notifications.data??[]).filter(n=>n.status!=="read");
  const markAll=useMutation({
    mutationFn:async()=>{
      const {data:auth}=await supabase.auth.getUser();
      if(!auth.user) throw new Error("Sign in again.");
      const {error}=await supabase.from("notifications").update({status:"read",read_at:new Date().toISOString()})
        .eq("user_id",auth.user.id).neq("status","read");
      if(error) throw new Error("Notifications could not be marked as read.");
    },
    onSuccess:()=>qc.invalidateQueries({queryKey:["notifications"]}),
  });
  return <div className="space-y-7">
    <PageHeader title="Notifications" description="Updates from your payments, campaigns, advertising balance and account." actions={<Button variant="outline" size="sm" onClick={()=>markAll.mutate()} disabled={!unread.length||markAll.isPending}><CheckCheck className="mr-2 h-4 w-4"/> Mark all read</Button>}/>
    {notifications.isError&&<p role="alert" className="text-sm text-destructive">Notifications could not be loaded.</p>}
    {notifications.data?.length?(
      <div className="divide-y divide-border/70 border-y border-border/70">
        {notifications.data.map(item=><article key={item.id} className={`flex gap-4 py-5 ${item.status==="read"?"opacity-65":""}`}>
          <div className="mt-1 rounded-xl bg-muted p-2"><MessageSquareText className="h-4 w-4"/></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{item.title}</h2><StatusBadge status={item.status==="failed"?"failed":item.status==="read"?"pending":"active"}>{item.status}</StatusBadge></div>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{item.body}</p>
            <p className="mt-2 text-xs text-muted-foreground">{item.category.replaceAll("_"," ")} · {item.channel.toUpperCase()} · {new Date(item.created_at).toLocaleString()}</p>
          </div>
          {item.status!=="read"&&<Button variant="ghost" size="sm" onClick={()=>markRead.mutate(item.id)} disabled={markRead.isPending}>Mark read</Button>}
        </article>)}
      </div>
    ):<EmptyState icon={Bell} title="You're all caught up" description="Payment, campaign, balance and withdrawal updates will appear here."/>}
  </div>;
}
