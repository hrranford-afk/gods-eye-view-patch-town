// Game-only reference gates. This file is not a crane controller.
const fail = why => ({ok:false, why});
const good = (extra={}) => ({ok:true,...extra});
const finite = Number.isFinite;
const positive = n => finite(n) && n>0;
const IDs=['existing_Lfront','existing_Lrear','existing_Rfront','existing_Rrear'];
export function frameGate({epoch, readings, datumId, jointsVerified, supportVerified}={}) {
  if (!Number.isSafeInteger(epoch)||epoch<0||typeof datumId!=='string'||!datumId||!Array.isArray(readings)||readings.length!==4) return fail('missing four measured readings/datum');
  if (jointsVerified!==true||supportVerified!==true) return fail('support/joints not witnessed');
  const heights=[];
  for(const id of IDs){
    const rs=readings.filter(r=>r?.id===id); if(rs.length!==1) return fail('missing/duplicate post');
    const r=rs[0];
    if(r.source!=='scene_contact'||r.contact!==true||r.epoch!==epoch||r.datumId!==datumId||!finite(r.z_m)) return fail('nominal, stale or uncontacted reading');
    heights.push(r.z_m);
  }
  if(heights.some(z=>Math.abs(z-.9)>.001+1e-12)||Math.max(...heights)-Math.min(...heights)>.002+1e-12) return fail('re-bed and re-probe');
  return good({frame_ready:true});
}
export function invalidateFrame(s){return {...s,epoch:s.epoch+1,readings:[],frame_ready:false,jointsVerified:false,supportVerified:false};}
const G=9.81, D=1.25, M=2;
const coords=[[-.75,-.6],[.75,-.6],[-.75,.6],[.75,.6]];
const names=['rear_L','rear_R','front_L','front_R'];
export function liftGate(s={}){
  const {epoch, anchors, latches, kit, crab, load}=s;
  if(!Number.isSafeInteger(epoch)||epoch<0||s.crabCount!==1||s.stationLevel!==true||s.dry!==true||s.driveStopped!==true||s.pathClear!==true||s.sidepull!==false) return fail('station conditions/one crab/vertical only');
  if(!kit||kit.epoch!==epoch||kit.adapterVerified!==true||kit.clearanceVerified!==true||kit.brakeVerified!==true||kit.ptoVerified!==true||kit.loadPathVerified!==true||!positive(kit.maxReach_m)||!positive(kit.maxHookHeight_m)||!positive(kit.componentLimit_N)||!positive(kit.maxMoment_Nm)) return fail('kit not calibrated');
  if(!crab||crab.source!=='measured_model'||!positive(crab.mass_kg)||![crab.x_m,crab.y_m].every(finite)||Math.abs(crab.x_m)>.75||Math.abs(crab.y_m)>.6) return fail('crab mass/COM unknown');
  if(!load||load.source!=='measured_model'||load.slingVerified!==true||load.vertical!==true||!positive(load.mass_kg)||![load.x_m,load.y_m,load.height_m].every(finite)||load.height_m<0||load.height_m>kit.maxHookHeight_m||Math.hypot(load.x_m,load.y_m)>kit.maxReach_m) return fail('load or reach not validated');
  if(!Array.isArray(anchors)||anchors.length!==4||!Array.isArray(latches)||latches.length!==4) return fail('four anchors/latches required');
  const P=load.mass_kg*G*D,Wc=crab.mass_kg*G,W=P+Wc;
  const momentX=P*load.y_m+Wc*crab.y_m,momentY=P*load.x_m+Wc*crab.x_m;
  if(P*M>kit.componentLimit_N||P*Math.hypot(load.x_m,load.y_m)*M>kit.maxMoment_Nm) return fail('component force/moment exceeded');
  const reactions=[];
  for(let i=0;i<4;i++){
    const name=names[i], aa=anchors.filter(a=>a?.id===name), ll=latches.filter(a=>a?.id===name);
    if(aa.length!==1||ll.length!==1) return fail('duplicate/missing support');
    const a=aa[0],l=ll[0],[x,y]=coords[i];
    if(a.source!=='independent_proof'||a.epoch!==epoch||a.installed!==true||a.proofValid!==true||!positive(a.tension_N)||!positive(a.compression_N)||!positive(a.shear_N)||!finite(a.motion_m)||a.motion_m<0||a.motion_m>.002||!finite(a.x_m)||!finite(a.y_m)||Math.abs(a.x_m-x)>.001||Math.abs(a.y_m-y)>.001) return fail('anchor evidence/position/motion invalid');
    if(l.epoch!==epoch||l.seated!==true||l.pinRetained!==true||l.contact!==true||!positive(l.tension_N)||!positive(l.compression_N)) return fail('latch not positively retained/rated');
    // Equal-stiffness idealization, no horizontal load in P1.
    const r=W/4+momentX*y/(4*.6**2)+momentY*x/(4*.75**2);
    const limit=r>=0?Math.min(a.compression_N,l.compression_N):Math.min(a.tension_N,l.tension_N);
    if(Math.abs(r)*M>limit) return fail('support capacity exceeded: '+name);
    reactions.push({id:name,x,y,reaction_N:r});
  }
  return good({reactions,vertical_N:W,load_N:P,trialRequired:true});
}
export function raiseGate(s){const g=liftGate(s); if(!g.ok)return g;
  const t=s.trial;if(!t||t.epoch!==s.epoch||t.loadId!==s.load.id||typeof t.loadId!=='string'||!t.loadId||t.brakeHeld!==true||t.noSlip!==true||t.anchorStable!==true||!finite(t.height_m)||Math.abs(t.height_m-.05)>.005||!finite(t.tension_N)||t.tension_N<s.load.mass_kg*G*.95||t.tension_N>g.load_N*1.05) return fail('50 mm trial not witnessed');return good({canRaise:true});}
export function releaseGate(s={}){return s.supportContact===true&&s.slackMeasured===true&&s.slingDetached===true&&s.hookStowed===true&&s.noSuspendedLoad===true?good():fail('lower, support, detach and stow before unlatching');}
export function faultAction({suspended,loweringPathClear,brakeAvailable}={}){return suspended?(brakeAvailable===false?'STOP_DRIVE_EMERGENCY_RESCUE_NO_VERIFIED_BRAKE':'STOP_DRIVE_AND_HOLD_BRAKE_CALL_RESCUE'):'STOP_AND_INSPECT';}
