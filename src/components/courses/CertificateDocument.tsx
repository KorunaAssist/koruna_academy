import { TrainerSignature } from './TrainerSignature';
import { useId } from 'react';

interface Props {
  trainerProfileId?: string | null;
  recipientName: string;
  displayCourseTitle: string;
  displayTrainerName: string;
  displayIssueDate: string;
  printable?: boolean;
  organizationCode?: 'KA' | 'KC';
  certificateId?: string;
}

export function CertificateDocument({ recipientName, displayCourseTitle, displayTrainerName, displayIssueDate, printable = false, trainerProfileId, organizationCode = 'KA', certificateId }: Props) {
  const waveId = `kc-certificate-wave-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  if (organizationCode === 'KC') return <div id={printable ? 'printable-certificate' : undefined} style={{width:'100%',maxWidth:'960px',aspectRatio:'2080 / 1230',containerType:'inline-size',position:'relative',overflow:'hidden',background:'#fff',border:'1px solid #d7e2eb',borderRadius:'16px',boxShadow:'0 12px 36px rgba(24,52,77,.08)',fontFamily:'Inter, system-ui, sans-serif',color:'#18344d',textAlign:'center'}}>
    <div aria-hidden="true" style={{position:'absolute',top:0,left:0,width:'100%',height:'1.4%',background:'#18344d'}}/>
    <div aria-hidden="true" style={{position:'absolute',bottom:0,left:0,width:'100%',height:'1.4%',background:'#18344d'}}/>
    <svg aria-hidden="true" viewBox="0 0 240 120" preserveAspectRatio="none" style={{position:'absolute',top:0,right:0,width:'32%',height:'17%',pointerEvents:'none'}}><defs><linearGradient id={`${waveId}-top`} x1="1" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10283d"/><stop offset="55%" stopColor="#42799f"/><stop offset="100%" stopColor="#d5e9f7"/></linearGradient></defs><path d="M0 0H240V108C165 95 150 26 0 0Z" fill={`url(#${waveId}-top)`}/><path d="M72 0H240V67C189 60 164 20 72 0Z" fill="#18344d" opacity=".28"/></svg>
    <svg aria-hidden="true" viewBox="0 0 240 120" preserveAspectRatio="none" style={{position:'absolute',bottom:0,left:0,width:'32%',height:'17%',transform:'rotate(180deg)',pointerEvents:'none'}}><defs><linearGradient id={`${waveId}-bottom`} x1="1" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10283d"/><stop offset="55%" stopColor="#42799f"/><stop offset="100%" stopColor="#d5e9f7"/></linearGradient></defs><path d="M0 0H240V108C165 95 150 26 0 0Z" fill={`url(#${waveId}-bottom)`}/><path d="M72 0H240V67C189 60 164 20 72 0Z" fill="#18344d" opacity=".28"/></svg>
    <svg aria-hidden="true" viewBox="0 0 420 210" preserveAspectRatio="none" style={{position:'absolute',top:'1.5%',right:'1.5%',width:'43%',height:'27%',pointerEvents:'none'}}>{Array.from({length:11},(_,index) => <path key={index} d={`M ${20 + index * 12} 0 C ${115 + index * 5} ${22 + index * 4}, ${170 + index * 3} ${120 + index * 4}, 420 ${172 + index * 3}`} fill="none" stroke="#91b2c7" strokeWidth=".8" opacity=".38"/>)}</svg>
    <div aria-hidden="true" style={{position:'absolute',inset:'2.2%',border:'2px solid #18344d',pointerEvents:'none'}}/>
    <div aria-hidden="true" style={{position:'absolute',inset:'3.3%',border:'1px solid #bcd5e4',pointerEvents:'none'}}/>
    <img src="/koruna-logo.svg" alt="Koruna & Co" style={{position:'absolute',top:'8%',left:'50%',transform:'translateX(-50%)',width:'12%',height:'8%',objectFit:'contain'}}/>
    <div style={{position:'absolute',top:'20%',left:'8%',width:'84%',fontSize:'clamp(9px, 3.1cqi, 32px)',fontWeight:750,lineHeight:1.15}}>Certificate of Completion</div>
    <div style={{position:'absolute',top:'27%',left:'10%',width:'80%',fontSize:'clamp(5px, 1.5cqi, 15px)',color:'#536575'}}>This certificate is proudly presented to</div>
    <div style={{position:'absolute',top:'37.3%',left:'16%',width:'68%',fontSize:'clamp(9px, 4.6cqi, 44px)',fontWeight:800,lineHeight:1.15,overflowWrap:'anywhere'}}>{recipientName}</div>
    <div aria-hidden="true" style={{position:'absolute',top:'47.3%',left:'11.5%',width:'77%',height:'1px',background:'#d7e2eb'}}/>
    <div style={{position:'absolute',top:'51.2%',left:'20%',width:'60%',fontSize:'clamp(5px, 1.5cqi, 15px)',lineHeight:1.3,color:'#536575'}}>has successfully completed all course requirements and demonstrated<br/>proficiency in the material covered</div>
    <div style={{position:'absolute',top:'64.5%',left:'20%',width:'60%',fontSize:'clamp(5px, 1.5cqi, 15px)',fontWeight:700,letterSpacing:'.2em',color:'#536575'}}>COURSE</div>
    <div style={{position:'absolute',top:'67.2%',left:'17.5%',width:'65%',fontSize:'clamp(6px, 2.25cqi, 22px)',fontWeight:800,lineHeight:1.25,overflowWrap:'anywhere'}}>{displayCourseTitle}</div>
    <TrainerSignature profileId={trainerProfileId} trainerName={displayTrainerName} style={{top:'77%',left:'14%',width:'24%',height:'5.5%',objectPosition:'center bottom'}}/>
    <div style={{position:'absolute',top:'82.5%',left:'14%',width:'24%',fontSize:'clamp(5px, 2cqi, 19px)',fontWeight:700,overflowWrap:'anywhere'}}>{displayTrainerName}</div>
    {certificateId && <div style={{position:'absolute',top:'82.5%',left:'36%',width:'28%',fontSize:certificateId.length > 24 ? 'clamp(4px, 1.05cqi, 10px)' : 'clamp(5px, 2cqi, 19px)',lineHeight:1.2,fontWeight:700,overflowWrap:'anywhere'}}>{certificateId}</div>}
    <div style={{position:'absolute',top:'82.5%',left:'62%',width:'24%',fontSize:'clamp(5px, 2cqi, 19px)',fontWeight:700}}>{displayIssueDate}</div>
    <div style={{position:'absolute',top:'89%',left:'14%',width:'24%',fontSize:'clamp(4px, 1.5cqi, 15px)',color:'#536575'}}>Trainer</div>
    <div style={{position:'absolute',top:'89%',left:'36%',width:'28%',fontSize:'clamp(4px, 1.5cqi, 15px)',color:'#536575'}}>Certificate Number</div>
    <div style={{position:'absolute',top:'89%',left:'62%',width:'24%',fontSize:'clamp(4px, 1.5cqi, 15px)',color:'#536575'}}>Completion Date</div>
  </div>;
  return (
      <div
        id={printable ? "printable-certificate" : undefined}
        style={{
          width: '100%',
          maxWidth: '960px',
          containerType: 'inline-size',
          borderRadius: '24px',
          boxShadow: '0 12px 36px rgba(0, 0, 0, 0.08), 0 2px 6px rgba(0, 0, 0, 0.04)',
          position: 'relative',
          overflow: 'hidden',
          background: '#ffffff'
        }}
      >
        {/* Base Image Template */}
        <img
          src="/Certificate.png"
          alt="Certificate Template"
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            userSelect: 'none'
          }}  
        />

        {/* ── Dynamic Text Overlays ── */}

        {/* 1. Recipient Name Overlay */}
        <div style={{
          position: 'absolute',
          top: '37.3%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '68%',
          textAlign: 'center',
          background: '#ffffff',
          padding: '0.25cqi 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <span style={{
            fontSize: 'clamp(8px, 4.6cqi, 44px)',
            fontWeight: 800,
            color: '#b8185c',
            lineHeight: 1.15,
            letterSpacing: '-0.01em',
            fontFamily: 'Inter, system-ui, sans-serif'
          }}>
            {recipientName}
          </span>
        </div>

        {/* 2. Course Title Overlay */}
        <div style={{
          position: 'absolute',
          top: '67.2%',
          left: '50%',
          transform: 'translateX(-50%)',
          width: '65%',
          textAlign: 'center',
          background: '#ffffff',
          padding: '0.16cqi 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <span style={{
            fontSize: 'clamp(5px, 2.25cqi, 22px)',
            fontWeight: 800,
            color: '#111827',
            lineHeight: 1.25,
            fontFamily: 'Inter, system-ui, sans-serif'
          }}>
            {displayCourseTitle}
          </span>
        </div>

        <TrainerSignature profileId={trainerProfileId} trainerName={displayTrainerName} />
        {/* 3. Trainer Overlay */}
        <div style={{
          position: 'absolute',
          top: '82.5%',
          left: '26%',
          transform: 'translateX(-50%)',
          width: '24%',
          textAlign: 'center',
          background: '#ffffff',
          padding: '0.16cqi 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <span style={{
            fontSize: 'clamp(4px, 1.6cqi, 15px)',
            fontWeight: 700,
            color: '#111827',
            fontFamily: 'Inter, system-ui, sans-serif'
          }}>
            {displayTrainerName}
          </span>
        </div>

        {/* Cover the certificate-number label embedded in the template. */}
        <div aria-hidden="true" style={{
          position: 'absolute',
          top: '81%',
          left: '36%',
          width: '28%',
          height: '13%',
          background: '#ffffff'
        }} />

        {/* 5. Completion Date Overlay */}
        <div style={{
          position: 'absolute',
          top: '82.5%',
          left: '74%',
          transform: 'translateX(-50%)',
          width: '24%',
          textAlign: 'center',
          background: '#ffffff',
          padding: '0.16cqi 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <span style={{
            fontSize: 'clamp(4px, 1.6cqi, 15px)',
            fontWeight: 700,
            color: '#111827',
            fontFamily: 'Inter, system-ui, sans-serif'
          }}>
            {displayIssueDate}
          </span>
        </div>
      </div>
  );
}
