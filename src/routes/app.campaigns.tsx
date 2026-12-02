import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Megaphone, Pause, RefreshCw, LoaderCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/app/kit";
import { useActiveBusiness } from "@/lib/business";
import { supabase } from "@/lib/supabase";
import { formatMoney } from "@/lib/finance";
import { createMetaCampaign, listBusinessCampaigns, pauseMetaCampaign, syncMetaCampaignInsights } from "@/lib/campaigns.functions";

export const Route=createFileRoute("/app/campaigns")({
  head:()=>({meta:[
    {title:"Campaigns — Kaliza"},
    {name:"description",content:"Create and manage Facebook and Instagram advertising campaigns."},
    {property:"og:title",content:"Campaigns — Kaliza"},
    {property:"og:description",content:"Create and manage Facebook and Instagram advertising campaigns."},
    {property:"og:type",content:"website"},{name:"twitter:card",content:"summary"},
  ]}),
  component:CampaignsPage,
});

type Campaign= {
  id:string;name:string;objective:string;status:string;pause_reason:string|null;budget_minor:number;currency:string;
  provider_campaign_id:string|null;created_at:string;
  campaign_performance?:Array<{date:string;impressions:number;reach:number;clicks:number;spend_minor:number;results:number;frequency:number|null;cpc_minor:number|null;cost_per_result_minor:number|null}>;
};

function CampaignsPage(){
  const {active}=useActiveBusiness();
  const qc=useQueryClient();
  const [name,setName]=useState("");
  const [budget,setBudget]=useState("");
  const [destinationUrl,setDestinationUrl]=useState("");
  const [imageUrl,setImageUrl]=useState("");
  const [headline,setHeadline]=useState("");
  const [countryCode,setCountryCode]=useState("RW");
  const [ageMin,setAgeMin]=useState("18");
  const [ageMax,setAgeMax]=useState("65");
  const [formError,setFormError]=useState<string|null>(null);
  const [notice,setNotice]=useState<string|null>(null);

  const config=useQuery({
    queryKey:["campaign-config"],
    queryFn:async()=>{
      const {data,error}=await supabase.from("platform_config").select("currency,currency_precision,min_active_balance_minor").eq("id",true).single();
      if(error) throw error; return data;
    },
  });
  const campaigns=useQuery({
    queryKey:["business-campaigns",active?.id],
    enabled:!!active,
    queryFn:async()=>{
      const {data:session}=await supabase.auth.getSession();
      if(!session.session||!active) throw new Error("Sign in and select a business.");
      return await listBusinessCampaigns({data:{accessToken:session.session.access_token,businessId:active.id}}) as Campaign[];
    },
  });
  const create=useMutation({
    mutationFn:async()=>{
      if(!active||!config.data) throw new Error("Select a business and wait for wallet settings to load.");
      const amount=Number(budget);
      if(!Number.isFinite(amount)||amount<=0) throw new Error("Enter a valid total campaign budget.");
      const factor=10**config.data.currency_precision;
      const {data:session}=await supabase.auth.getSession();
      if(!session.session) throw new Error("Sign in again.");
      return await createMetaCampaign({data:{
        accessToken:session.session.access_token,businessId:active.id,name,budgetMinor:Math.round(amount*factor),
        destinationUrl,imageUrl,headline,countryCode:countryCode.toUpperCase(),
        ageMin:Number(ageMin),ageMax:Number(ageMax),
      }});
    },
    onSuccess:async result=>{
      setFormError(null);setNotice("Campaign created and activated in Meta.");
      setName("");setBudget("");setDestinationUrl("");setImageUrl("");setHeadline("");
      await qc.invalidateQueries({queryKey:["business-campaigns",active?.id]});
      await qc.invalidateQueries({queryKey:["business-wallet",active?.id]});
      if(!result.ok) setNotice("Campaign execution did not start.");
    },
    onError:error=>{setNotice(null);setFormError(error instanceof Error?error.message:"Campaign creation failed.");},
  });
  const sync=useMutation({
    mutationFn:async()=>{
      if(!active) throw new Error("Select a business.");
      const {data:session}=await supabase.auth.getSession();if(!session.session) throw new Error("Sign in again.");
      return syncMetaCampaignInsights({data:{accessToken:session.session.access_token,businessId:active.id}});
    },
    onSuccess:async result=>{setNotice(`Updated ${result.synced} campaign performance rows from Meta.`);await qc.invalidateQueries({queryKey:["business-campaigns",active?.id]});},
    onError:error=>setFormError(error instanceof Error?error.message:"Meta sync failed."),
  });
  const pause=useMutation({
    mutationFn:async(campaignId:string)=>{
      if(!active) throw new Error("Select a business.");
      const {data:session}=await supabase.auth.getSession();if(!session.session) throw new Error("Sign in again.");
      return pauseMetaCampaign({data:{accessToken:session.session.access_token,businessId:active.id,campaignId}});
    },
    onSuccess:async()=>{setNotice("Meta confirmed the campaign is paused.");await qc.invalidateQueries({queryKey:["business-campaigns",active?.id]});},
    onError:error=>setFormError(error instanceof Error?error.message:"Could not pause the campaign."),
  });

  const all=campaigns.data??[];
  const activeRows=all.filter(c=>c.status==="active");
  const pausedRows=all.filter(c=>c.status==="paused"||c.status==="pending_approval");
  const historyRows=all.filter(c=>["completed","failed"].includes(c.status));
  const totalSpend=all.reduce((sum,c)=>sum+(c.campaign_performance??[]).reduce((s,p)=>s+Number(p.spend_minor),0),0);
  const totalReserved=all.filter(c=>["active","paused","pending_approval"].includes(c.status)).reduce((s,c)=>s+Number(c.budget_minor),0);
  const currency=config.data?.currency??"USD";

  const renderRows=(rows:Campaign[],emptyTitle:string,emptyDescription:string)=>rows.length?(
    <div className="divide-y divide-border/70 border-y border-border/70">
      {rows.map(c=>{
        const metrics=c.campaign_performance??[];
        const impressions=metrics.reduce((s,p)=>s+Number(p.impressions),0);
        const clicks=metrics.reduce((s,p)=>s+Number(p.clicks),0);
        const spend=metrics.reduce((s,p)=>s+Number(p.spend_minor),0);
        return <article key={c.id} className="grid gap-4 py-5 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold">{c.name}</h3><StatusBadge status={c.status==="active"?"active":c.status==="failed"?"failed":"pending"}>{c.status.replaceAll("_"," ")}</StatusBadge></div>
            <p className="mt-1 text-xs text-muted-foreground">{c.objective.replaceAll("_"," ")} · {c.currency} · Created {new Date(c.created_at).toLocaleDateString()}</p>
            {c.pause_reason&&<p className="mt-2 text-xs text-muted-foreground">Status detail: {c.pause_reason.replaceAll("_"," ")}</p>}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span>Budget reserved <strong className="num text-foreground">{formatMoney(c.budget_minor,c.currency)}</strong></span>
              <span>Spend reported <strong className="num text-foreground">{formatMoney(spend,c.currency)}</strong></span>
              <span>Impressions <strong className="num text-foreground">{impressions.toLocaleString()}</strong></span>
              <span>Clicks <strong className="num text-foreground">{clicks.toLocaleString()}</strong></span>
            </div>
          </div>
          {c.status==="active"&&<div className="flex items-start"><Button variant="outline" size="sm" disabled={pause.isPending} onClick={()=>pause.mutate(c.id)}><Pause className="mr-2 h-4 w-4"/> Pause</Button></div>}
        </article>;
      })}
    </div>
  ):<Panel><EmptyState icon={Megaphone} title={emptyTitle} description={emptyDescription}/></Panel>;

  return <div className="space-y-8">
    <PageHeader title="Campaigns" description="Kaliza creates and manages campaigns on Facebook and Instagram through the central Meta account." actions={<Button variant="outline" onClick={()=>sync.mutate()} disabled={!active||sync.isPending}><RefreshCw className={sync.isPending?"mr-2 h-4 w-4 animate-spin":"mr-2 h-4 w-4"}/> Sync Meta results</Button>}/>
    {!active?<EmptyState icon={Megaphone} title="Select a business" description="Choose a business before creating or reviewing campaigns."/>:(
      <>
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="border-b border-border/70 pb-4 sm:border-b-0 sm:border-r sm:pr-5"><p className="text-xs text-muted-foreground">Budget reserved</p><p className="num mt-2 text-2xl font-semibold">{formatMoney(totalReserved,currency)}</p></div>
          <div className="border-b border-border/70 pb-4 sm:border-b-0 sm:border-r sm:px-5"><p className="text-xs text-muted-foreground">Meta spend reported</p><p className="num mt-2 text-2xl font-semibold">{formatMoney(totalSpend,currency)}</p></div>
          <div className="pb-4 sm:pl-5"><p className="text-xs text-muted-foreground">Active campaigns</p><p className="num mt-2 text-2xl font-semibold">{activeRows.length}</p></div>
        </div>
        <Panel>
          <div className="mb-5"><h2 className="text-lg font-semibold">Launch a traffic campaign</h2><p className="mt-1 text-sm text-muted-foreground">Set the total lifetime budget, audience and creative. Kaliza reserves the full budget, creates the campaign, ad set, creative and ad paused, then activates only after all assets are confirmed.</p></div>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={e=>{e.preventDefault();setFormError(null);setNotice(null);create.mutate();}}>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="campaign-name">Campaign name</Label><Input id="campaign-name" required minLength={3} maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Kigali weekend offer"/></div>
            <div className="space-y-2"><Label htmlFor="campaign-budget">Total lifetime budget ({currency})</Label><Input id="campaign-budget" type="number" required min="0.01" step="0.01" value={budget} onChange={e=>setBudget(e.target.value)} placeholder="50"/></div>
            <div className="space-y-2"><Label htmlFor="campaign-country">Audience country (ISO code)</Label><Input id="campaign-country" required minLength={2} maxLength={2} value={countryCode} onChange={e=>setCountryCode(e.target.value.toUpperCase())}/></div>
            <div className="space-y-2"><Label htmlFor="age-min">Minimum age</Label><Input id="age-min" type="number" min="18" max="65" value={ageMin} onChange={e=>setAgeMin(e.target.value)}/></div>
            <div className="space-y-2"><Label htmlFor="age-max">Maximum age</Label><Input id="age-max" type="number" min="18" max="65" value={ageMax} onChange={e=>setAgeMax(e.target.value)}/></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="destination">Destination website</Label><Input id="destination" type="url" required value={destinationUrl} onChange={e=>setDestinationUrl(e.target.value)} placeholder="https://example.com/offer"/></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="creative-image">Public HTTPS image URL</Label><Input id="creative-image" type="url" required value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="https://.../campaign-image.jpg"/></div>
            <div className="space-y-2 md:col-span-2"><Label htmlFor="creative-headline">Ad headline (max 40 characters)</Label><Input id="creative-headline" required maxLength={40} value={headline} onChange={e=>setHeadline(e.target.value)} placeholder="Your offer headline"/></div>
            <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
              <p className="max-w-xl text-xs leading-5 text-muted-foreground">This first builder supports traffic campaigns. The Meta connection and Page must be configured by the Kaliza administrator. Campaign duration and currency-unit conversion are controlled centrally.</p>
              <Button type="submit" disabled={create.isPending||!config.data}>{create.isPending?<LoaderCircle className="mr-2 h-4 w-4 animate-spin"/>:<Megaphone className="mr-2 h-4 w-4"/>} Create and launch</Button>
            </div>
          </form>
          {formError&&<p role="alert" className="mt-4 flex items-start gap-2 text-sm text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0"/>{formError}</p>}
          {notice&&<p role="status" className="mt-4 text-sm text-success">{notice}</p>}
        </Panel>
        {campaigns.isError&&<p role="alert" className="text-sm text-destructive">Campaign data could not be loaded. Refresh to try again.</p>}
        <Tabs defaultValue="active">
          <TabsList><TabsTrigger value="active">Active ({activeRows.length})</TabsTrigger><TabsTrigger value="paused">Paused ({pausedRows.length})</TabsTrigger><TabsTrigger value="history">History ({historyRows.length})</TabsTrigger></TabsList>
          <TabsContent value="active">{renderRows(activeRows,"No active campaigns","A campaign appears here after Meta confirms the campaign, ad set, creative and ad are all created and activated.")}</TabsContent>
          <TabsContent value="paused">{renderRows(pausedRows,"No paused campaigns","Campaigns paused by you, low balance, or a withdrawal request appear here with their reason.")}</TabsContent>
          <TabsContent value="history">{renderRows(historyRows,"No campaign history","Completed and failed campaign records remain available here.")}</TabsContent>
        </Tabs>
      </>
    )}
  </div>;
}
