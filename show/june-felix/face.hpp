#pragma once
#include "geometry.hpp"
#include "form.hpp"
#include "complexion.hpp"
#include "identity.hpp"

namespace jf {
enum Role {JUNE,FELIX,OKAFOR,ADA};
// A child's proportions, worked into the finished head of a grown woman of the family: everything between the brow and the
// chin moves in under a tall round forehead, the middle of the face gets small, the eyes large. The crown, the ears and the
// back of the skull stay where hats and hair expect them.
struct AdaForm {
    static constexpr float eyes=.10f;     // larger
    static constexpr float middle=.19f;   // narrower, of the nose and the mouth
    static constexpr float EYE_X=33.5f;
    // How far each height of the face moves up: eyes a little down, nose, mouth and chin up towards them.
    static constexpr float EYES_DOWN=2.0f;
    static float lift(float y){
        static constexpr P row[]={{-130,23.6f},{-112,22.4f},{-92,19.2f},{-74,15.3f},{-54.85f,11.f},{-44,7.7f},{-34,4.5f},{-24,1.6f},{-14,-.7f},{-5,-EYES_DOWN+.2f},{0,-EYES_DOWN},{14,-EYES_DOWN},{32,-1.5f},{50,0}};
        return profile(row,y);
    }
    static constexpr float JAW=3.f;       // the edge of the jaw climbs this much more towards the ear: no jaw corner
    static V at(V p){
        float front=ss(-34.f,14.f,p.z);
        for(float s:{-1.f,1.f}){
            V d=p-V{EYE_X*s,1.f,66};
            float w=ss(41.f,19.f,sqrtf(d.x*d.x+d.y*d.y))*ss(20,46,p.z);
            p.x+=eyes*w*d.x;p.y+=eyes*w*d.y;p.z+=eyes*.6f*w*d.z;
        }
        p.x*=1-middle*ss(20,48,p.z)*ss(62,28,fabsf(p.x))*ss(3,-25,p.y)*(1-.75f*ss(-62,-92,p.y));
        p.y+=front*lift(p.y)+JAW*ss(-46,-84,p.y)*ss(-34,-6,p.z)*ss(34,-4,p.z);
        return p;
    }
    static V at(V p,V* n){
        V q=at(p);
        if(n){
            const float h=.05f;
            simd_float3x3 J=simd_matrix((at(p+V{h,0,0})-q)/h,(at(p+V{0,h,0})-q)/h,(at(p+V{0,0,h})-q)/h);
            *n=unit(simd_mul(simd_inverse(simd_transpose(J)),*n),*n);
        }
        return q;
    }
    static void apply(Mesh& mesh,size_t start){
        Frame f=mesh.f;float inv=1.f/dot(f.x,f.x);
        for(size_t i=start;i<mesh.v.size();i++){
            auto& a=mesh.v[i];V p=f.local(a.p.xyz)*inv;
            if(p.z<=-34||p.y>=50)continue;
            V n={dot(a.n.xyz,f.x),dot(a.n.xyz,f.y),dot(a.n.xyz,f.z)};
            a.p.xyz=f.at(at(p,&n));a.n.xyz=f.normal(n);
        }
    }
};
// Portrait calibration. Convert angles in the skull frame to iris travel.
inline constexpr float gazeYaw=.731f,gazePitch=.91f;
struct Expression {
    float jaw=0,close=0,press=0,pucker=0,funnel=0,tuck=0,stretch=0,lift=0,lower=0,side=0;
    float tongue=0,th=0,smile=0,wry=0,frown=0,pout=0,cheek=0;
    float blink=0,squint=0,wide=0,droop=0;
    float inner=0,outer=0,knit=0,arch=0;
    float gazeX=0,gazeY=0;
    float speech=0;  // solved after the 27 authored channels have been loaded
    float sibilant=0;
};
struct Head {
    // Ada's eyes, on the resting head (AdaForm makes them a little larger still), mm.
    static constexpr float ADA_EYE=18.6f;               // from the middle to a corner
    static constexpr float ADA_LIDS[2]={13.6f,11.9f};   // how far the lids stand open above and below
    static constexpr float ADA_IRIS=11.0f;              // before IRIS, which makes everybody's a little larger
    static constexpr float ADA_CHEEK=5.f;               // how full her cheeks are, over a grown woman's
    static constexpr float ADA_TAPER=2.6f;              // and how gently they start under the eyes: a steep start is a shelf that catches light from above
    static constexpr float ADA_SMILE=.4f;               // the folds round a smile, against a grown woman's
    static constexpr float ADA_LIP=1.14f;               // her upper lip is no darker than the lower: a shade there ages her
    static constexpr float ADA_EVEN=.25f;               // how much of the crooked half of a smile she keeps: hers is even
    static constexpr float ADA_ROW=.008f;               // her tooth row curves back less, or the far corner of a smile is an empty gap from the side
    static constexpr float ADA_ROOT=2.6f;               // how far the root of her nose lies back between the eyes
    static constexpr float ADA_FOLD=3.3f;               // the one fine crease lies close over the lashes: no heavy lid
    Role who;
    Expression e;
    bool man,elder,kid;
    float convergence,eyeX,eyeR,mouthY;
    float pupil=.558f,moisture=0;
    V complexion,vermilion,brow;
    V tissue{};
    std::shared_ptr<const Articulation> movement;
    const Articulation* detail=nullptr;
    Head(Role id,Expression expr={},float vergence=.7f):who(id),e(expr),man(id==FELIX||id==OKAFOR),elder(id==OKAFOR),kid(id==ADA),convergence(vergence){
        if(kid){e.wry*=ADA_EVEN;e.side*=ADA_EVEN;}
        {
            // Mr. Okafor speaks with Felix's lips and lids and Ada with June's; the shapes they start from are their own.
            movement=identity::perform(man,{
                std::clamp(e.smile,0.f,.81f),
                std::clamp(e.jaw,0.f,.84f),
                std::clamp(e.funnel+.41f*e.pucker,0.f,.755f),
                std::clamp(e.inner+.28f*e.knit-.26f,-.35f,.964f),
                std::clamp(e.wide-.72f*e.squint,-.61f,.893f)},{
                std::clamp(e.stretch,-.233f,.814f),
                std::clamp(e.lift,-.107f,.814f),
                std::clamp(e.lower,-.131f,.758f),
                sat(e.close),
                std::clamp(e.frown,0.f,.786f),
                std::clamp(e.pucker,0.f,.787f)});
            if(kid||elder){
                auto own=std::make_shared<Articulation>(*movement);
                own->style=nullptr;     // the leads' combed hair is theirs alone
                own->orbit.active=false;
                movement=own;
            }
            detail=movement.get();
        }
        eyeX=elder?33.9f:man?32.264f:kid?33.5f:33.049f;
        eyeR=kid?ADA_EYE:elder?18.85f:man?16.80f:17.45f;
        mouthY=elder?-67.2f:man?-62.79f:-54.85f;
        complexion=rgb(elder?0x734b3a:man?0xac7a5c:kid?0xbe8461:0xc38b73);
        vermilion=rgb(elder?0x74443a:man?0x8a5144:kid?0xbd7265:0xb4564f);
        brow=rgb(elder?0x7d7771:man?0x3d271d:kid?0x46291c:0x4b2d22);
    }
    float width(float y)const{
        static constexpr P w[]={{-113,0},{-111.5f,11},{-109,17.5},{-104,25.75},{-98,33.4},{-88,44.64},{-78,53.25},
        {-62,63.85},{-41,72.32},{-25,75.63},{-7,76.8},{12,76.5},{36,77},{60,73},{78,63},{92,46},{102,28},{107,12},{108,0}};
        // Different longitudinal sections through the gonion, cheek arch
        // and temple. Keep enough breadth behind the hinge of the jaw
        // while tapering all the way from June's cheek to her chin.
        static constexpr P june[]={{-113,0},{-112.5f,5.1f},{-111.5f,8.9f},{-109,14.4f},{-104,21.0f},{-98,27.3f},
            {-88,35.2f},{-78,41.9f},{-62,52.0f},{-41,63.2f},{-25,70.44f},{-7,71.53f},
            {12,71.84f},{36,74.35f},{60,72.79f},{78,63.19f},{92,46.5f},{102,28},{107,12},{108,0}};
        static constexpr P felix[]={{-113,0},{-112.5f,6.35f},{-111.5f,10.93f},{-109,18.72f},{-104,28.76f},{-98,37.58f},
            {-88,48.24f},{-78,56.01f},{-65,62.05f},{-41,68.32f},{-25,72.38f},{-7,74.03f},
            {12,73.79f},{36,74.97f},{60,72.36f},{78,62.63f},{92,46.13f},{102,28},{107,12},{108,0}};
        // A child: full cheeks high up, and a small round chin under them.
        static constexpr P ada[]={{-113,0},{-112.5f,5.4f},{-111.5f,9.6f},{-109,17.6f},{-104,27.6f},{-98,36.4f},{-88,46.8f},{-78,53.9f},
            {-62,61.4f},{-41,69.6f},{-25,74.0f},{-7,76.2f},{12,76.9f},{36,77.2f},{60,73},{78,63},{92,46},{102,28},{107,12},{108,0}};
        if(who==JUNE)return profile(june,y);
        if(who==FELIX)return profile(felix,y);
        if(kid)return profile(ada,y);
        return profile(w,y)+(man?3.75f:0.f)*ss(-113,-98,y)*ss(21,-62,y)
            +(elder?9.35f:0.f)*ss(-113,-87,y)*ss(106,77,y);
    }
    float front(float y)const{
        static constexpr P z[]={{-113,51},{-111,60.5},{-107,65.55},{-100,69.98},{-94,71.7},{-87,72.98},{-80,74.37},
            {-72,77.5},{-64,78.4},{-52,79.5},{-39,80.4},{-25,80},{-12,78},{4,76.5},{18,79},{30,80},{62,74},{84,60},{99,40},{107,15},{108,0}};
        // The front and back surfaces meet at a single rounded pole.
        // Sculpt the chin in section so a profile has one continuous arc
        // from the labiomental crease to the underside, even in speech.
        static constexpr P june[]={{-113,60},{-112.5f,62.27f},{-111,65.42f},{-107,70.53f},
            {-100,73.61f},{-92,74.39f},{-85,74.54f},{-78,75.27f},{-70,77.12f},{-60,78.37f},
            {-52,79.16f},{-39,80.29f},{-25,80},{-12,78},{4,76.5f},{18,79},{30,80},
            {62,74},{84,60},{99,40},{107,15},{108,0}};
        static constexpr P felix[]={{-113,58},{-112.5f,61.14f},{-110,67.47f},{-105,73.08f},
            {-99,76.18f},{-92,77.43f},{-83,77.26f},{-77,77.67f},{-71,79.45f},
            {-64,79.93f},{-52,79.84f},{-39,80.4f},{-25,80},{-12,78},{4,76.5f},{18,79},{30,80},
            {62,74},{84,60},{99,40},{107,15},{108,0}};
        if(!man)return profile(june,y);
        if(who==FELIX)return profile(felix,y);
        return profile(z,y)+(man?1.82f:0.f)*ss(-42,-91,y);
    }
    float back(float y)const{
        static constexpr P z[]={{-113,51},{-111,42},{-105,21},{-95,-2},{-83,-23},{-69,-45},{-53,-73},{-28,-93},
            {0,-101},{35,-99},{58,-89},{80,-70},{98,-45},{107,-16},{108,0}};
        static constexpr P june[]={{-113,60},{-112.5f,55.82f},{-111,49.8f},{-105,29.4f},{-95,2.3f},{-83,-20.4f},
            {-69,-45},{-53,-73},{-28,-93},{0,-101},{35,-99},{58,-89},{80,-70},{98,-45},{107,-16},{108,0}};
        static constexpr P felix[]={{-113,58},{-112.5f,53.64f},{-111,47.8f},{-105,26.3f},{-95,2.3f},{-83,-25.9f},
            {-69,-48},{-53,-73},{-28,-93},{0,-101},{35,-99},{58,-89},{80,-70},{98,-45},{107,-16},{108,0}};
        if(!man)return profile(june,y);
        if(who==FELIX)return profile(felix,y);
        return profile(z,y);
    }
    // A close rounded vowel can still have space between the teeth.
    // Let the lower arch and the soft tissue over the chin descend as
    // one. The lips hold the smaller opening in front of that space.
    float roundingSpace()const{
        float round=sat(e.pucker+.69f*e.funnel);
        return e.speech*(1-.886f*e.sibilant)*(man?3.51f:3.323f)*round*round*(1-.63f*sat(e.tuck))*(1-.76f*sat(e.close));
    }
    float jawDrop()const{return 11.85f*e.jaw-1.3f*e.pout+roundingSpace();}
    float smile(float side)const{return e.smile+side*e.wry;}
    float browHeight(float x,float s)const{
        float t=(x-9.f)/49.f;
        {
            // First a thick straight sweep and a hinged tail, then the
            // corrugator pulls the nose end down and in. Felix's worried
            // arches pivot on the inner quarter, leaving the outer tail.
            float head=ss(.68f,-.015f,t);
            float tail=ss(.648f,1.077f,t);
            float lift=man?16.6f:9.57f;
            // The brows at rest. Hers rise from a soft head to an arch over the outer rim of the iris and come
            // down in a long thin tail. His lie nearly level along the bone.
            static constexpr P hers[]={{-.1f,21.7f},{0,22.3f},{.22f,24.5f},{.46f,27.0f},{.62f,27.8f},{.77f,27.0f},{.9f,24.9f},{1.05f,21.2f}};
            static constexpr P his[]={{-.1f,23.5f},{0,24.f},{.22f,25.4f},{.46f,26.7f},{.60f,26.8f},{.75f,25.2f},{.9f,21.7f},{1.05f,17.0f}};
            static constexpr P young[]={{-.1f,20.4f},{0,21.0f},{.22f,22.9f},{.46f,24.4f},{.62f,24.5f},{.77f,23.6f},{.9f,22.0f},{1.05f,19.2f}};
            static constexpr P old[]={{-.1f,23.4f},{0,23.9f},{.22f,25.4f},{.46f,26.6f},{.62f,26.6f},{.77f,25.1f},{.9f,22.3f},{1.05f,18.4f}};
            float base=profile(elder?old:man?his:kid?young:hers,t);
            float headTurn=man?bell((t+.019f)/.152f):bell((t+.006f)/.235f);
            float surprise=sat(.74f*e.wide+.56f*e.smile);
            float gather=man?.79f+.48f*e.knit-.38f*surprise:.792f-.14f*surprise;
            float bend=mix(.493f+.1f*head,.61f*head+.39f*headTurn,gather);
            // Lift the entire arc on an intake of breath. Unlike
            // worry, this motion does not leave the outer third low.
            float arch=ss(.182f,.905f,e.wide+.33f*e.smile)*ss(.056f,.533f,e.inner);
            float high=e.inner*(elder?.52f:1.f)*lift*bend+arch*(man?6.32f:3.19f)*(1-.317f*tail);
            float turn=man?(3.92f*e.inner+.89f*e.knit)*(t-.12f)*(1-.99f*surprise):0;
            return base-turn-(man?2.2f:1.9f)*e.inner*(1-.8f*surprise)*ss(.55f,1.02f,t)+e.outer*(3.77f+3.31f*t)+high
                -e.knit*(1.48f+(man?4.58f:3.08f)*head-.945f*headTurn)
                +e.arch*s*(1.37f+2.57f*t)+s*(.18f+.22f*t);
        }
    }
    // Lines of compression run vertically from the corrugators
    // and transversely above them. Fit one moving crease to both the
    // tissue and its shaded trough to prevent sliding over the face.
    float glabella(float x,float y)const{
        float h=y-(man?32.4f:25.7f);
        return x-(man?7.84f:6.93f)+.033f*h-(man?.0086f:.0044f)*h*h;
    }
    float foreheadLine(float x,float y)const{
        float lift=man?46.61f+1.837f*sat(e.wide)+1.54f*sat(e.smile):37.85f;
        float apex=man?1.44f:1.93f;
        return y-lift-(man?5.067f:2.42f)*e.inner-.91f*e.outer
                +apex*sinf(.076f*x-.21f)+.0029f*x*x;
    }
    float foreheadLift(float x)const{
        if(man)return ss(.117f,.967f,.83f*e.inner+.413f*e.knit+.072f*e.outer+.143f*e.wide)*
            bell((x+.75f)/14.49f);
        return .568f*ss(.235f,.928f,.813f*e.inner+.39f*e.outer+.073f*e.wide)*bell(x/26.6f);
    }
    static constexpr float NOSE_TIP=-27.9f;     // June's. A small round button, not far below the eyes; film.metal knows it as well
    // A single surface from the glabella through tip, alae and columella.
    // Nostril colour follows the curved undercut at the base of each ala.
    float tipY()const{return elder?-40.74f:man?-34.78f:NOSE_TIP;}
    float noseScale()const{return (elder?1.38f:man?1.218f:.91f)*(1+.033f*e.smile);}
    float nostril(float x,float y,float* inner=nullptr)const{
        // The nasal base is slightly asymmetric. Track the apertures
        // with the alar cartilages and lift them as the cheeks rise.
        float side=tanhf(.43f*x);
        float w=noseScale();
        float u=(fabsf(x)-8.68f*w)/(3.17f*w);
        float v=y-tipY()+7.63f-.21f*side+.28f*e.smile;
        if(elder)return bell(u,(v-.87f*u+.31f*u*u)/(1.27f+.11f*side));
        // The alar muscles lift the wings slightly on a wide
        // opening. Rounded vowels pull the upper lip toward the
        // septum. Limit the travel at either end of the jaw range.
        float stretch=ss(.04f,.64f,e.jaw);
        float gather=ss(.023f,.94f,e.funnel+.413f*e.pucker);
        float draw=ss(.0f,.83f,e.smile);
        float columella=(man?-1.0244f:1.5505f)+(man?-.4995f:1.7172f)*draw+.287f*e.wry;
        float reach=(man?8.8922f:8.0585f)+(man?-.241f:-.1988f)*draw;
        float radius=(man?3.80f-.611f*side:3.55f+.30f*side)*((man?1.1433f:1.1344f)+(man?-.2017f:-.0696f)*side);
        u=(fabsf(x-columella)-reach*w)/(radius*w);
        v=y-tipY()+(man?7.3455f:6.277f)+(man?-.1818f:-.3437f)*side;
        v+=(man?-.1169f:2.0126f)*draw+(man?-1.0045f:-1.3357f)*stretch
           +(man?-1.5719f:-1.3862f)*gather+(man?.533f:-.546f)*e.lift;
        float slope=(man?.896f:.8572f)+(man?-.0182f:-.4871f)*side;
        float edge=((man?1.046f:1.42f)+(man?-.051f:-.10f)*side)*((man?1.3719f:1.389f)+(man?-.1366f:-.0485f)*side);
        float section=(v-slope*u+(man?.4085f:.6023f)*u*u)/edge;
        if(inner){
            // The inner wall drops steeply under the cartilage. At
            // the floor it feathers into the upper lip much more slowly.
            float lateral=ss(-.88f,.81f,side);
            float q=section-(man?.094f-.039f*lateral:.211f);
            float width=man?.756f-.013f*lateral:.643f-.047f*lateral;
            float arch=ss(-.37f,.23f,q);
            float axis=u-(man?-.013f+.019f*lateral:.033f);
            float span=man?1.031f:.913f-.049f*lateral;
            if(detail&&detail->surfaces)
                *inner=detail->naris.aperture(x,axis,q,width,span);
            else *inner=bell(axis/span,q/(width*(1.366f-.716f*arch)));
        }
        return bell(u,section);
    }
    // The supporting cast uses softer, elliptical sections.
    float nasalSurface(float x,float y)const{
        float a=hypotf(x,.38f);
        float w=noseScale();
        constexpr float k=.91f;
        float v=y-tipY();
        // The tip has a steeper return on its underside. The crease
        // hooks around the outer edge of each wing into the nostril.
        float bridge=(elder?11.12f:7.36f)*bell(a/(11.12f*w), (y+18)/28.06f)+2.73f*bell(a/12,(y-3)/17);
        // The forward projection and the alae are separate volumes. A
        // hollow between them reveals the round tip even in a full profile.
        float d=a/((elder?12.56f:11.94f)*w);
        float e0=(v-.18f)/(v<.18f?12.91f:14.62f);
        float dome=expf(-.641f*(sq(d)+sq(e0))-.379f*sq(sq(d)+sq(e0)));
        float bulb=(man?15.52f:12.18f)*dome+1.19f*bell(a/(9.32f*w),(v+2.82f)/7.52f);
        bulb+=.67f*bell((a-4.11f*w)/(4.95f*w),(v+.86f)/6.14f);
        // The far ala has to roll away before the silhouette. A narrow
        // peak here produces a second pointed nose on a three-quarter.
        float wing=(man?9.06f:7.65f)*bell((a-13.16f*w)/(5.33f*w),(v+2.69f)/6.62f);
        float septum=4.27f*bell(a/(5.54f*w),(v+10.16f)/4.49f);
        float boundary=(a-16.73f*w+.12f*v+.041f*sq(v+2.87f));
        float crease=bell(boundary/1.63f,(v+1.46f)/6);
        float rim=bell((a-9.32f*w)/(4.89f*w),(v+5.27f-.19f*(a-9*w))/1.63f);
        float valley=bell((a-9.69f*w-.13f*v)/2.39f,(v+2.67f)/4.83f);
        return (bridge+bulb+wing+septum+.75f*rim-2.79f*nostril(x,y)-1.24f*crease-1.06f*valley)*k*ss(-16.413f,-4.53f,v);
    }
    float alarFold(float u,float t)const{
        return u-(man?16.7676f:14.7793f)+(man?.0075f:.0421f)*t+(man?.0365f:.0632f)*sq(t+1.12f);
    }
    // The undercut below the alar rim continues out to the fold,
    // sloping down toward the short columella. It is much softer than
    // the cartilage itself. Link the inner and outer halves at the rim.
    float narisRim(float u,float t)const{
        float cut=t+(man?7.076f:6.791f)-.268f*(u-9.1f)-.032f*sq(u-9.1f);
        return bell(cut/(man?1.81f:2.15f),(u-12.211f)/(man?6.92f:6.216f));
    }
    float sculptedNose(float x,float y)const{
        if(y< -51||y>29||fabsf(x)>39)return 0;
        static constexpr P june[]={{-51,0},{-42.6f,0},{-40.8f,1.6f},{-38.8f,6.6f},{-36.8f,11.6f},
            {-33.8f,16.5f},{-30.8f,19.1f},{-27.8f,19.7f},{-24.8f,18.1f},{-20,13.2f},{-15.5f,9.4f},
            {-9,6.7f},{0,5.0f},{12,2.7f},{21,.70f},{29,0}};
        static constexpr P felix[]={{-51,0},{-49,.34f},{-47,3.61f},{-45,8.31f},{-42,16.47f},
            {-39,22.03f},{-36,24.27f},{-33,24.891f},{-29,23.52f},{-21,19.04f},
            {-13,15.11f},{-3,9.76f},{9,4.73f},{19,1.34f},{29,0}};
        // Ada's is a button: hardly any bridge, and a small round tip that turns up.
        // The cartilages below add up to 2.6 mm under the tip; the line allows for that, so that the finished nose is round.
        static constexpr P ada[]={{-51,0},{-42,0},{-40,.9f},{-38,3.3f},{-36,6.3f},{-34,8.4f},{-32,9.7f},{-30,10.4f},{-28,10.6f},
            {-26,10.1f},{-24,9.f},{-22,7.5f},{-20,6.f},{-17.6f,4.4f},{-12.6f,2.2f},{-6,.6f},{2,0},{29,0}};
        float z=man?profile(felix,y):kid?profile(ada,y):profile(june,y);
        float t=y-tipY();
        float local=x-(man?-.666f:.819f)*bell(x/16.f,(t+3)/10.f);
        float a=hypotf(local,.316f),s=tanhf(x*.326f);
        float diameter=man?1.203f:.954f;
        float w=diameter*((man?1.0223f:1.1036f)+.035f*e.smile);
        float u=a/w;
        // The bridge rolls away at the outer edge of each plane. Low
        // on the tip, the same section narrows to form the columella.
        float arch=ss(17,3,t)*ss(-14,-5,t);
        float base=man?ss(-6.411f,-13.411f,t):ss(-4.977f,-11.977f,t);
        float r=10.17f+(man?1.0878f:.261f)*arch+(man?1.877f:1.62f)*ss(11,37,t)
               +(man?.817f:-.702f)*bell(t/14)-(man?5.0183f:4.8629f)*base;
        z+=(man?-.7608f:-1.3884f)*bell((t-.86f)/7.41f)+(man?.2925f:.5641f)*bell((t+6.34f)/4.33f)
           +(man?-.2992f:.8297f)*bell((t-15.5f)/12);
        float d=sq((u+.139f*s)/r);
        z-=(man?.915f:.897f)*bell((t+8.4f)/4.138f);
        float core=(z+(man?.318f:.102f)*bell(t/8.32f))*expf(-d*(.868f+arch*(.342f*d-.326f)));
        float p=(u-(man?10.9188f:12.7128f)+.118f*t+.11f*s)/(man?6.118f:6.71f);
        float q=(t+(man?1.9403f:-2.3409f)-.19f*s)/(man?8.06f:7.59f);
        float rho=sq(p)+sq(q);
        float wing=(man?8.0425f:5.3493f)*expf(-rho*(.59f+.38f*rho));
        // Soften the junction between the paired cartilages, preserving a
        // short groove where the wing folds back against the cheek.
        float span=(man?7.267f:6.29f)*ss(0,8,u)*ss(21,12,u)*bell((t+.79f)/11.f);
        float bulb=.5f*(core+wing+hypotf(core-wing,span));
        float edge=alarFold(u,t);
        float crease=bell(edge/(man?1.618f:1.7809f),(t+.668f)/6.972f);
        float ala=bell((u-(man?10.17f:9.12f))/4.69f,(t+5.11f-.19f*(u-9.6f))/2.03f);
        float split=bell((u-10.13f+.126f*t)/1.95f,(t+.21f)/5.81f);
        float under=bell(u/4.69f,(t+10.53f)/3.68f);
        float lip=bell((u-12.f)/7.98f,(t+6.63f)/3.41f);
        float pad=bell((u-7.97f)/4.13f,(t+6.17f)/4.44f);
        float roll=bell((u-9.41f)/5.31f,(t+4.85f)/4.063f);
        // The near wing turns into shadow more sharply than the
        // rounded bridge. Give the outer wall and the two cartilage pads
        // separate curvature so the highlight can cross them in profile.
        bulb+=roll*((man?.8127f:.5673f)+(man?-.1327f:.3658f)*s);
        bulb+=(man?-.3289f:-.6335f)*bell((u-15.63f)/3.42f,(t+.53f)/6.11f)
              +(man?-.2823f:-.0369f)*bell((u-11.211f)/4.68f,(t-3.86f)/3.93f)
              +(man?.8304f:-.247f)*bell((u-8.71f)/4.59f,(t-.32f)/4.61f)
              +(man?-.2128f:.149f)*bell((u-6.43f)/5.71f,(t+5.76f)/2.97f)
              +(man?.2055f:-.3865f)*bell((u-13.53f)/4.26f,(t+4.11f)/3.42f)
              +(man?-.3955f:.3378f)*bell(u/6.37f,(t+4.74f)/3.11f);
        return bulb+(man?.3425f:.5418f)*split-(man?1.317f:1.149f)*crease
                  +(man?.876f:1.325f)*ala+(man?.123f:-.657f)*lip+(man?1.032f:.542f)*pad
                  +(man?4.1895f:3.2578f)*under-(man?1.75f:1.25f)*nostril(x,y)
                  -(man?.233f:.389f)*narisRim(u,t);
    }
    // Six cross sections of the dorsum and alar cartilages.
    // Gaussian supports keep normals continuous across the septum.
    float bridge(float x,float t)const{
        static constexpr float section[2][24]={
            {
                0.07953f,0.17603f,0.01629f,-0.07003f,
                0.02033f,0.11301f,-0.05330f,-0.14245f,
                0.13164f,0.21913f,0.11686f,-0.26174f,
                0.19125f,-0.15184f,-0.01793f,-0.08791f,
                -0.21720f,-0.34531f,-0.11303f,-0.05618f,
                -0.18118f,-0.18724f,-0.08827f,-0.19600f,
            },
            {
                0.02630f,0.01114f,0.07564f,0.02343f,
                0.17183f,-0.02492f,-0.18181f,-0.19943f,
                0.23301f,0.29280f,0.27950f,-0.05373f,
                0.21836f,0.09537f,-0.13226f,-0.23585f,
                0.15237f,0.20995f,-0.08433f,0.03896f,
                0.20670f,0.12283f,-0.14388f,0.13569f,
            },
        };
        auto& relief=section[man];
        if(fabsf(x)>41||t< -25||t>32)return 0;
        float radius=man?1.086f:.941f;
        float dx=x/(6.24f*radius),u=dx*dx;
        float s[4]={expf(-u)};
        for(int i=1;i<4;i++)s[i]=expf(-sq(dx-i))+expf(-sq(dx+i));
        float z=0;
        constexpr float knot[][2]={{-10,4.73f},{-5.6f,3.83f},{-1.34f,4.36f},{3.66f,5.11f},{9.53f,6.431f},{18.38f,7.916f}};
        for(int i=0;i<6;i++){
            float w=bell((t-knot[i][0])/knot[i][1]);
            float c=0;
            for(int j=0;j<4;j++){
                float r=relief[4*i+j];
#ifdef JF_TAKE
                if(detail)r+=detail->naris.bridge[4*i+j];
#endif
                c+=r*s[j];
            }
            z+=w*c;
        }
        return z;
    }
    float nose(float x,float y)const{
        return elder?nasalSurface(x,y):sculptedNose(x,y)+bridge(x,y-tipY());
    }
    float contour(float x,float y,float c)const{
        float a=hypotf(x,2.25f)-.054f,s=tanhf(.18f*x);
        float z=mix(back(y),front(y),.5f+.5f*c);
        if(c<=0)return z;
        float dx=a-eyeX;
        float rise=browHeight(a,s);
        float roll=ss(-109,-92,y)*ss(97,60,y)*ss(.04,.55,c);
        const float soft=kid?ADA_SMILE:1.f;
        // Hers alone stand apart from the shared sum below, which has to round exactly as it always has for the leads.
        if(kid)z+=roll*(ADA_CHEEK*bell((a-45)/24,(y+55-3*e.cheek)/26)-ADA_TAPER*bell((a-28)/26,(y+30)/11))-ADA_ROOT*bell(a/15,(y-1)/15);
        z+=roll*((elder?4.36f:man?4.69f:kid?1.1f:4.66f)*bell((a-43)/25,(y+24-5*e.cheek)/22)
            +(kid?1.9f:3.11f)*e.cheek*bell((a-41)/20,(y+(kid?46:23))/(kid?25:16))
            -(man?7.01f:kid?1.6f:5.63f)*bell(dx/23,(y-3.14f)/17.7f)+2.3f*bell((a-39)/34,(y-2)/28)
            +(elder?5.48f:kid?1.0f:man?5.506f:3.983f)*bell(dx/26,(y-rise+1)/10.75f)
            -1.63f*bell((a-64)/16,(y-6)/20)
            +(elder?3.26f:man?2.217f:4.63f)*bell(a/32,(y-mouthY-3)/24)
            -(1.06f*e.smile+.173f)*soft*bell((a-21-.54f*(-y-47))/5.1f,(y+52)/14)
            +(who==JUNE?1.75f:2.77f)*bell((a-34)/25,(y+56)/26)
            -(elder?1.66f:man?1.38f:.94f)*bell(a/17,(y-mouthY+13)/(elder?4.11f:5.86f))
            +(elder?2.41f:man?2.01f:1.43f)*bell(a/21,(y+(elder?96:91))/(elder?13:16))
            -.76f*bell(a/2.6f,(y-mouthY-9)/5)
            +.7f*bell((a-4.3f)/2,(y-mouthY-9)/5.8f)
            +nose(x,y));
        if(!elder){
            // The two sides of the mentalis gather under the mouth.
            float chinPinch=bell((x-.76f)/3.94f,(y+93.12f)/7.42f);
            float chinBulge=bell((a-9.62f)/8.9f,(y+95.13f)/9.36f);
            z+=roll*(man?1.026f:.437f)*(chinBulge-.82f*chinPinch);
            // A plane below the forward cheek catches light separately
            // from the jaw and the pad around the mouth.
            z-=roll*(man?.792f:.681f)*bell((a-43.35f)/16.27f,(y+51.26f)/20.6f);
            z+=roll*(man?.54f:.487f)*bell((a-45.f)/19.f,(y+22.f)/16.f);
            float cheek=(y+36-5.37f*e.smile);
            float pout=(a-23.47f+.44f*(y+52)+1.72f*e.smile);
            float hollow=bell((a-48)/14,(y+50)/16);
            float pull=sat(smile(s)*.97f+.27f*e.cheek);
            float worry=sat(.63f*e.knit+.44f*e.inner)*(kid?.2f:1.f);   // a young forehead hardly creases
            float hook=glabella(a,y);
            float yHook=y-(man?33.4f:25.71f);
            z+=roll*worry*((man?1.36f:.94f)*bell(a/7.47f,yHook/13.37f)
                         -(man?1.05f:.78f)*bell(hook/2.05f,yHook/9.52f)
                         +.417f*bell((hook-1.961f)/1.481f,yHook/8.44f));
            float path=a-(man?21.4f:16.33f)+.533f*(y+(man?43:38))-1.72f*pull;
            float furrowWeight=ss(-31,-42,y)*ss(-65,-49,y);
            // Cushions of the cheek rise into the lower lid and tighten
            // at the nasolabial fold. Small bilateral differences survive
            // even when the two sides have identical animation controls.
            z+=roll*((man?1.66f:2.12f)*bell((a-36)/22,cheek/19)
               +pull*((man?2.47f:1.31f)*bell((a-45)/24,cheek/21)
                      +furrowWeight*((man?1.77f:1.12f)*bell((path-7)/7.61f)
                                   -(man?1.89f:.68f)*soft*bell(path/(man?3.19f:5.1f))))
               +(.66f*s+.49f)*bell((a-25)/28,(y+34)/26)
               +e.smile*(2.32f*bell((a-34)/16,cheek/14)-.94f*soft*bell(pout/2.68f,(y+53)/14))
               -(man?.47f:.116f)*hollow-.31f*bell((pout+4.5f)/3,(y+51)/9)
               -.074f*e.knit*bell((a-4.78f)/1.75f,(y-23)/9.56f));
            // The upper cheek tucks beneath the rim of the orbit. A
            // restrained tear trough turns out at the cheekbone.
            float bag=y+14.72f-.0091f*sq(dx)-.047f*dx-2.78f*e.cheek;
            float temple=ss(44,55,a)*ss(74,57,a);
            float furrow=foreheadLine(x,y);
            z-=foreheadLift(x)*ss(.44f,.89f,c)*((man?.52f:.30f)*bell(furrow/1.95f)
                      +.267f*bell((furrow-6.07f)/2.48f)-.32f*bell((furrow+2.31f)/1.83f));
            z+=roll*((man?.20f:.12f)*bell((a-34)/19,(bag-2.41f)/4.24f)
                -(man?.13f:.07f)*bell((a-29)/18,(bag+1.46f)/3.f)
                -.09f*(e.squint+.51f*e.smile)*temple*
                   (bell((y+.36f*(a-53)+2)/1.75f)+bell((y-.29f*(a-51)-2)/1.95f)));
        }
        if(elder){
            // Weight carried low in the cheeks, heavier orbital ridge and
            // characteristic bags, laughter lines and shallow forehead furrows.
            float bag=y+14.f-.0097f*sq(dx);
            float fold=a-24+.48f*(y+49)+2.31f*e.smile;
            z+=roll*(5.86f*bell((a-46)/25,(y+56)/28)
                +2.56f*bell((a-40)/28,(y+18)/9)
                -.40f*bell(bag/3.1f,dx/21)
                -.12f*bell((bag+4.1f)/2.6f,dx/19)
                +1.7f*bell(dx/23,(y-rise)/13)
                -1.25f*bell(fold/3.f,(y+58)/17)
                +1.03f*bell((fold-5.53f)/3.65f,(y+55)/17)
                -.68f*bell((a-4)/2,(y-26)/9));
            z-=creasePattern(a,y)*.29f;
        }
        return z;
    }
    float creasePattern(float x,float y)const{
        float wrinkle=0;
        for(int k=-1;k<=1;k++){
            float line=44+6.26f*k+2.11f*sinf(.116f*x+k)+e.inner*1.64f;
            wrinkle+=bell((y-line)/1.21f,x/39);
            // Three fine lines fan out from the outer corner, as they do on somebody who has laughed a lot.
            float fan=-1.2f+k*(1.6f+.36f*(x-50))+.05f*(x-50);
            wrinkle+=(.55f+.45f*sat(.8f*e.smile+.8f*e.cheek))*bell((y-fan)/1.05f,(x-58)/6.5f);
        }
        return wrinkle;
    }
    float grey(float a,float y)const{
        // A shaped beard with a separate moustache. Use the rest surface
        // coordinate so the whiskers stay rooted when the mouth opens.
        // Up the cheek it thins out over a finger's width: single hairs, no line.
        float jaw=ss(-60,-84,y-.648f*a)*ss(-24,-49,y);
        jaw*=ss(20,38,a)+ss(-77,-87,y)*ss(38,20,a);
        // In front of the ear it runs up into the sideburn. The strip narrows towards the top, as the hairline does.
        float side=a/std::max(1.f,width(y)),inner=mix(.955f,.80f,ss(4,-42,y));
        float link=ss(inner-.10f,inner+.07f,side)*ss(18,-6,y);
        // The moustache stops short of the lip: some of the red shows below it.
        float up=y+MOUSTACHE+4.83f*sq(a/28);
        float moustache=ss(36,26,a)*bell(up/(up<0?3.9f:5.0f));
        return sat(std::max(jaw+link,moustache*1.17f));
    }
    float plane(float x,float y)const{return contour(x,y,root(1-sq(x/std::max(.1f,width(y)))));}
    struct Eye {
        float q,d,peak,upper,lower;
    };
    static constexpr float JOY[2]={3.0f,2.8f};       // how far a full smile lifts the lower lids, mm, {hers,his}
    static constexpr float OPEN[2][2]={{1.75f,1.05f},{.85f,.55f}};   // how much further the lids open, mm: {hers,his} x {upper,lower}
    Eye orbit(float x)const{
        float a=fabsf(x),s=x<0?-1:1;
        float q=(a-eyeX)/eyeR;
        float d=fabsf(q);
        float bell=powf(sat(1-q*q),elder?.559f:kid?.50f:man?.549f:.603f);
        float tilt=(elder?.436f:kid?.3f:man?.958f:4.931f)*std::clamp(q,-1.f,1.f);
        tilt+=(man?.446f:.078f)+(man?.796f:-.208f)*(1-q*q)*ss(1,.84f,d);
        float mid=ss(1.5f,.7f,d)*(tilt+e.gazeY*(man?10.076f:12.362f)-.094f+e.cheek*.65f+s*.19f);
        float b=sat(e.blink);
        float shut=mid-3.42f*bell;
        float top=mid+bell*((kid?ADA_LIDS[0]:elder?10.75f:man?10.49f:10.21f)+3.327f*e.wide+(man?6.37f:10.83f)*std::min(0.f,e.gazeY)-(man?3.9f:kid?1.8f:5.4f)*e.droop-3.23f*e.squint+.78f*q+.61f*s*e.arch);
        // The lower lid follows the cornea less than the upper lid as
        // attention drops to a page. This narrows the opening naturally.
        float low=mid+bell*(-4.9f*std::min(0.f,e.gazeY)+(kid?-ADA_LIDS[1]:elder?-9.55f:man?-8.89f:-8.62f)+3.21f*e.squint+1.98f*e.cheek-.21f*q+.29f*q*q);
        if(!kid){       // a child's lids are two plain arcs
            // A flatter lower lid and the lacrimal corner. Keep enough
            // visible sclera on the side away from a moving iris.
            float corner=ss(.17f,.37f,fabsf(e.gazeX));
            top+=bell*((man?.474f:.25f)-.86f*q+(man?.33f:-.32f)*q*q-(man?.39f:1.33f)*corner);
            // The upper lid runs nearly level across the pupil, then
            // turns sharply into the outer canthus. Round the inner
            // corner without rotating the entire eye with that lift.
            float medial=ss(.06f,-.836f,q);
            // A gently level section across the pupil, with the
            // inner corner held just above the cheek as it rises.
            float lateral=ss(.213f,.96f,q);
            top+=bell*((man?.264f:-.648f)*medial-(man?.229f:.736f)*lateral);
            if(!man)top+=bell*.257f*ss(.45f,-.21f,q);
            low+=bell*(man?.076f-.514f*medial-.568f*e.wide:
                            -.637f-.324f*medial+.219f*lateral);
            top+=bell*((man?-1.138f:-4.571f)*q+(man?.57f:1.98f)*medial);
            low+=bell*((man?-.486f:-4.023f)*q-(man?.215f:.51f)*medial);
            shut-=bell*q*(man?.42f:2.76f);
            top+=bell*((man?1.894f:1.759f)*e.wide+1.12f*ss(.08f,.22f,e.gazeY));
            low+=bell*((man?.371f:1.023f)-.78f*q+.213f*q*q+(man?.19f:.77f)*corner-1.67f*e.wide);
            low-=bell*.691f*ss(.12f,.31f,e.gazeY);
            shut-=bell*.69f*q;
            // Fit the arc at the inner and outer thirds independently.
            // Both corrections fade into the two canthi and the closed
            // tarsal seam. Gaze and lid travel are coupled on each side.
            float lateralRoll=jf::bell((q-.526f)/.319f);
            float turn=s*std::clamp(e.gazeX,-.346f,.346f);
            float elevation=std::clamp(e.gazeY,-.31f,.31f);
            if(man){
                top+=bell*(.084f*s-.777f*q+(.177f+.192f*s)*q*q
                           +.109f*jf::bell((q+.612f)/.27f)
                           -1.23f*elevation+turn*(.361f+.29f*q)
                           -.057f*smile(s)+.059f*e.wide+.119f*e.frown);
                low+=bell*(-.438f+q*(-.067f+.387f*s)+.249f*s*q*q
                           -.184f*jf::bell((q+.62f)/.274f)-.069f*lateralRoll
                           -.909f*elevation+1.06f*turn-.094f*smile(s)
                           +.066f*e.wide+.094f*e.frown+.495f*e.knit);
            }else{
                top+=bell*(-.135f+.047f*s+q*(-.431f+.27f*s)
                           +q*q*(-.23f+.443f*s)+1.267f*lateralRoll
                           +.099f*jf::bell((q+.62f)/.279f)-1.139f*turn-.067f*e.knit);
                low+=bell*(.079f+.079f*s+q*(-.711f+.193f*s)
                           -q*q*(.545f+.307f*s)+.732f*elevation+.126f*e.squint
                           -.037f*e.frown-.237f*e.knit);
            }
        }
        {
            // Smiling eyes. The cheek carries the lower lid up into a soft arc over the bottom of the iris, the outer
            // half first, and the upper lid settles a touch. The pupil always stays clear.
            float joy=ss(.12f,.85f,.62f*smile(s)+.50f*e.cheek)*(1-.8f*sat(e.wide))*(1-.6f*sat(1.6f*e.squint));
            low+=bell*JOY[man]*joy*(1+.16f*q-.10f*q*q);
            top-=bell*.24f*JOY[man]*joy;
            // Rounder than the measured eye: at rest the iris all but touches both lids. A wide eye, a squint and
            // a grin already do their own work, so there it is held back, and nobody ever stares.
            float rounder=(1-.75f*sat(e.wide))*(1-.55f*sat(e.squint))*(1-.55f*ss(.35f,.95f,e.smile));
            if(!kid){top+=bell*OPEN[man][0]*rounder;low-=bell*OPEN[man][1]*rounder;}
        }
        if(elder){
            top-=bell*(1.47f+.59f*q);
            low+=bell*(.496f-.34f*q);
        }
        // The tarsal plate rides on the eye. On a downward glance it
        // rolls over the iris and the lower margin gives way beneath it.
        // A broad grin raises the outer cheek without exposing a white
        // crescent over the pupil. Keep the inner corner almost still.
        float down=ss(-.012f,-.212f,e.gazeY);
        float follow=bell*(.81f+.19f*ss(-1.f,.22f,q))*(1-.22f*sat(e.wide));
        float happy=ss(.19f,.86f,smile(s));
        top-=follow*((elder?2.42f:kid?1.74f:man?1.48f:1.47f)*down+(man?.519f:.312f)+.282f*happy);
        low+=follow*(.77f*happy*ss(-.6f,.53f,q)-(man?2.72f:1.61f)*down);
        shut-=follow*1.59f*down;
        if(detail)detail->eyelid(s,q,bell,top,low,shut);
        return {q,d,bell,mix(top,shut,b),mix(low,shut,b)};
    }
    float cornea(float x,float y)const{
        float dx=fabsf(x)-eyeX;
        // Tangent plane slopes back towards the temples. The corneal bulge
        // stays continuous under both lids even in the closed-eye pose.
        float radius=man?35.78f:36.12f;
        return (man?69.669f:kid?72.6f:70.79f)-(man?.274f:.33f)*dx-radius+root(radius*radius-dx*dx*.964f-y*y);
    }
    float lid(float x,float y,float z,float edge,bool upper,Eye o)const{
        float distance=fabsf(y-edge);
        float lateral=ss(1.26f,.99f,o.d);
        float sphere=cornea(x,y);
        float blend=ss(upper?12.f:10.f,0.f,distance)*lateral;
        blend=ss(upper?11.88f:13.1f,upper?.25f:-.71f,distance)*ss(1.54f,.93f,o.d);
        float upperDistance=(kid?ADA_FOLD:man?5.82f:5.416f)+.57f*o.q-1.26f*sq(o.q);
        float crease=upper?(man?1.47f:kid?.8f:1.392f)*bell((distance-upperDistance)/1.43f)*(1-.91f*e.blink):
            .24f*bell((distance-3.44f)/1.47f);
        float volume=(upper?1.57f:.82f)+(upper?1.41f:.481f)*bell((distance-1.42f)/1.47f);
        {
            if(!upper){
                // Support the lash line with a soft cushion. Extending the
                // full sphere into the cheek creates a deep horizontal slot
                // and a bright ridge beneath it on a half-closed eye.
                float cushion=ss(.0f,3.86f,distance);
                sphere=mix(sphere,cornea(x,edge)+.416f*cushion,
                           ss(0,4.76f,distance)*(1-.48f*e.blink));
                volume=.572f+.216f*bell((distance-1.963f)/2.872f);
                blend=ss(kid?14.f:15.45f,.104f,distance)*ss(1.54f,.93f,o.d);
            }else{
                sphere=mix(sphere,cornea(x,edge)-.78f,
                           ss(0,5.8f,distance)*(1-.64f*e.blink));
                volume=(man?1.37f:1.41f)+.83f*bell((distance-1.41f)/2.95f);
            }
            if(upper){
                // The folded surface above the lash line meets the bony
                // orbit in a narrow highlight. This disappears on a blink.
                float fold=bell((distance-upperDistance-1.63f)/1.54f);
                volume+=(man?.30f:.42f)*fold*(1-.86f*e.blink);
            }
            crease*=upper?(man?.753f:.749f):.29f;
        }
        return mix(z,sphere+volume,blend)-crease*lateral;
    }
    float mouthCenter()const{return 2*e.side+(detail?detail->offset():0.f);}
    float mouthWidth()const{
        float draw=sat(.91f*e.pucker+.73f*e.funnel);
        float size=0;
        {
            // The corners travel laterally when the incisors are bared.
            // The philtrum can still contract during a rounded vowel.
            float pull=sat(.81f*e.lift+.57f*e.stretch+.25f*e.lower);
            size=man?-.061f+.307f*e.smile-.066f*e.jaw-.16f*e.funnel:
                .751f*e.smile+1.021f*pull-.092f*e.jaw-.136f*e.frown
                -.249f*e.funnel+.181f*e.pucker+.122f*e.close;
        }
        if(detail)size+=detail->width();
        const float ring=RING*sat(e.pucker+.73f*e.funnel)*(1-.7f*ss(.08f,.42f,e.smile));      // by itself: it rounds the same in every build
        return size+(elder?27.2f:man?23.196f:20.735f)
               +(man?11.774f:10.291f)*(1-.674f*draw)*e.smile+2.77f*e.stretch-4.83f*e.pucker-3.71f*e.funnel-ring;
    }
    float lipOpening()const{
        float round=sat(e.pucker+.73f*e.funnel);
        // The lip seal travels inwards on round vowels. The fleshy
        // vermilion border can stay broad even for a small round aperture.
        float opening=1-.272f*e.pucker-.228f*e.funnel+.078f*e.jaw*round;
        opening-=(man?.069f:.094f)*round-.055f*round;
        return opening;
    }
    struct Mouth {float q,in,top,low;};
    // The shape of a smile, {hers,his}. The line stays low under the nose and turns up toward the corners, a crescent and
    // not a V, and the last of a big one goes into width and cheeks instead of height. The opening is a bow: full to
    // near the ends and round there, so a corner is soft and never a dark point.
    static constexpr float INNER=.50f;               // how light the inside of the cheek is at the ends of a smile
    static constexpr float ROUND[2]={1.7f,1.4f};    // how far the ends of a full open smile turn down, mm, {hers,his}; less in a small one
    static constexpr float APPLE=1.f;                // how much June's cheeks round in a smile
    static constexpr float RING=3.6f;                // how much further rounded lips draw in, mm
    static constexpr float POUT=.42f;                // how far rounded lips come forward: a small ring, not a beak
    static constexpr float CUPID=.55f;               // the two peaks of her upper lip and the notch between them
    static constexpr float REST=1.f;                 // the curve of June's closed mouth
    static constexpr float SETTLE[2]={.10f,.12f};    // how much of the climb a full smile gives up
    static constexpr float BOW[2]={2.5f,2.4f};       // how square the bow is: 2 is an ellipse
    static constexpr float FRONT=4.f;                // how far the front teeth come forward of a plain arch, mm
    static constexpr float ARCH[2]={.10f,.06f};      // how far the side teeth follow the line of the lip
    float crescent(float q,float tip)const{
        float plain=ss(.096f,1.108f,q);
        if(tip<=0)return plain;
        float u=q/1.108f,curve=powf(u,1.75f)*powf(1+powf(u,10.f),-.175f);
        return mix(plain,curve,(man?.55f:.85f)*ss(.05f,.60f,tip))*(1-SETTLE[man]*sat(tip));
    }
    float beam(float tip)const{return ss(.10f,.62f,tip)*(1-.6f*sat(e.pucker+.73f*e.funnel));}
    // A rounded vowel is a plain ring only on a straight face. Said through a smile it keeps the smile's corners.
    float plain(float tip)const{return 1-.9f*ss(.08f,.42f,tip);}
    // How far the line of the lips has climbed at x: the side teeth go with it.
    float climb(float x)const{
        float tip=smile(x<0?-1.f:1.f);
        if(tip<=0)return 0;
        float q=std::min(1.f,fabsf(x-mouthCenter())/mouthWidth());
        return ARCH[man]*beam(tip)*(crescent(q,tip)-crescent(0,tip))*(man?13.778f:12.108f)*tip;
    }
    Mouth lips(float x)const{
        float w=mouthWidth(),k=(x-mouthCenter())/w;
        float q=fabsf(k);
        float tip=smile(x<0?-1.f:1.f);
        float round=sat(e.pucker+.73f*e.funnel);
        float d=q/lipOpening();
        float arc=powf(sat(1-d*d),(man?.613f:.669f)-.079f*round)*ss(1,.894f,d);
        const float glad=beam(tip);
        if(glad>0)arc=mix(arc,powf(sat(1-powf(d,BOW[man])),.52f)*ss(1.f,.965f,d),glad);
        float th=sat(e.th)*(1-sat(e.tuck));
        float aperture=(.054f+e.jaw*(man?18.21f:16.768f)+e.lift*3.39f+e.lower*2.76f+e.funnel*(man?3.542f:2.681f)+e.pucker*2.07f+e.smile*(man?2.919f:4.126f)+(2.35f-1.49f*e.speech)*th)
            *(1-ss(.16f,.88f,e.close))*(1-.585f*sat(e.tuck));
        float line=(mouthY-(man?.324f:.298f)*bell(q/.26f)+.12f*bell((q-.37f)/.24f)
            +(crescent(q,tip)*(man?13.778f:12.108f)*tip
              -ss(.096f,1.108f,q)*((man?5.869f:5.236f)*e.frown+1.03f*e.jaw))*(1-.54f*round)
            -e.jaw*1.34f+e.pout*1.63f+e.tuck*.74f+.36f*k);
        line+=round*bell(q/.77f)*.69f;
        {
            line+=ss(.73f,1.06f,q)*((man?.019f:-.047f)+(man?1.338f:.779f)*e.smile-1.48f*e.jaw-(man?1.857f:1.527f)*e.frown);
            line+=bell((q-.33f)/.379f)*((man?.013f:-.356f)+.69f*e.frown);
            line+=ss(.612f,.945f,q)*e.smile*(man?1.849f:.633f)*(1-.71f*round);
            line-=(man?2.762f:.45f)*e.smile*bell((q-.555f)/.355f);
            line+=(man?.423f:.211f)*arc*bell((q-.616f)/.341f);
        }
        line+=.713f*e.side*bell((q-.67f)/.417f)+(man?.339f:.22f)*e.smile*bell((k-.64f)/.51f);
        {
            // At the corners the lips turn down and in behind the
            // projecting central pad. Lift only the side pulled by a smile.
            float grin=ss(.19f,.75f,tip);
            float cusp=ss(.317f,.945f,q);
            float spread=sat(.53f*e.stretch+.88f*e.lift+.44f*e.lower);
            line-=((man?.19f:.86f)*grin+(man?.33f:.69f)*spread)*arc;
            line-=cusp*((man?1.56f:.56f)*grin-.391f*e.frown)*(1-.684f*round);
            line+=.391f*bell((q-.56f)/.446f)*round;
            // At rest the corners sit level or a hair above: tired, never cross.
            line+=ss(.34f,1.f,q)*(man?.30f:.72f)*(1-.713f*round);
            if(!man){
                // Her own mouth at rest: a small dip under the bow of the upper lip, a soft wave to either side, and
                // corners that turn up a hair. Grief, a set jaw and speech each let go of it.
                float kind=(1-glad)*(1-round)*(1-ss(0.f,.30f,e.frown))*(1-ss(.10f,.50f,e.knit))*(1-.6f*sat(e.press));
                line+=REST*(-.50f*bell(q/.18f)+.34f*bell((q-.38f)/.20f)-.16f*bell((q-.72f)/.18f)+1.10f*ss(.66f,1.02f,q))*kind;
                line-=1.15f*ss(.40f,1.f,q)*ss(.25f,.80f,e.knit)*(1-ss(.05f,.40f,tip))*(1-round);      // a stern mouth is level
            }
            // Keep the contracting lip pulled taut across a sustained
            // rounded vowel, and let the lower lip drop on open speech.
            if(!man){
                float reveal=ss(.146f,.236f,e.jaw)*ss(.473f,.291f,e.jaw)*(1-grin)*(1-round);
                float strain=ss(.066f,.34f,e.frown)*ss(.03f,.189f,e.jaw);
                float release=(1-ss(.131f,.756f,e.close))*(1-.91f*sat(e.tuck));
                aperture+=(1.034f*reveal+.817f*strain*(1-round)*ss(.42f,.261f,e.jaw))*release;
                line-=(.29f*reveal+.127f*strain)*bell(q/.673f);
                line+=.469f*ss(.46f,.94f,q)*.77f*(1-grin)*(1-round);
            }
            aperture*=1+(man?.048f:.26f)*ss(.157f,.313f,e.jaw)*ss(.68f,.398f,e.jaw)*(1-.93f*round);
        }
        // On a smile the modiolus draws up as the lower lip flattens.
        // Round the bottom of a spoken O before the corners pinch in.
        {
            arc*=1-.073f*round*sq(sat(d));
            line+=ss(.536f,.963f,q)*(.663f*e.jaw-.296f*e.smile);
            line-=.284f*arc*round*bell(q/.379f);
        }
        {
            float pull=sat(.81f*e.lift+.57f*e.stretch+.25f*e.lower);
            float part=ss(.075f,.276f,e.jaw+.23f*e.smile+.18f*pull)*(1-ss(.25f,.78f,e.close));
            float turn=ss(.52f,.971f,d);
            float rim=bell((d-.61f)/.296f);
            // Different arcs for the upper pad, the two lateral pads
            // and the corners. Both lips still meet on the same seam.
            if(!man){
                line+=.039f-.35f*e.jaw-.733f*round+.38f*pull-.149f*e.close-.046f*e.smile+.186f*e.frown;
                line+=turn*(-.103f+.05f*e.smile-.168f*round-.057f*pull-.03f*k);
                line+=part*(-.141f*bell(d/.28f)+(.5f-.171f*round)*rim+.184f*k);
                float tuck=part*(-.046f-.039f*round-.015f*e.frown+.058f*pull);
                arc*=1+tuck*d*d*ss(1.02f,.81f,d)-part*(.038f+.044f*k)*rim;
                aperture*=.979f-.013f*e.smile+.017f*pull-.031f*round;
            }else{
                line+=.106f-.276f*e.jaw-.211f*round-.061f*pull-.285f*e.close-.168f*e.smile+.103f*e.frown;
                line-=turn*(.158f+.219f*e.smile+.101f*round)+.037f*part*rim;
                float tuck=part*(-.022f-.033f*round+.015f*e.smile);
                arc*=1+tuck*d*d*ss(1.02f,.81f,d)+part*.088f*k*rim;
                aperture*=.997f+.031f*e.smile-.019f*round;
            }
        }
        // The last few millimetres of an open smile turn down into the corner, so it ends round and not in a point.
        if(glad>0)line-=ROUND[man]*mix(.42f,1.f,ss(.62f,.92f,tip))*glad*sat(aperture/7)*ss(.78f,1.f,d);
        float top=line+(((man?.282f:.316f)+.108f*round)*aperture+e.lift*1.54f+e.smile*(man?1.99f:2.085f)-.19f*th)*mix(arc,sat(1-d*d),(man?.5f:.85f)*glad);
        // The upper arch cannot lift to hide behind a pursed lip.
        // Instead both pads roll down over the enamel. The move falls
        // away toward the commissures, with a wider arc on an open O.
        if(e.speech>0){
            float seal=1-ss(.28f,.91f,e.close);
            // Pull back the lower pad as the teeth approach. Show a
            // glimpse of the lower edge on a strong S. Keep the rising
            // corners and the compression on a neighbouring M or F.
            float hiss=e.sibilant*seal*(1-.97f*sat(e.tuck));
            // The teeth hold the channel through S and Z. The lips
            // stay mobile as the jaw settles under the consonant.
            float resist=mix(.312f,.681f,ss(4.5f,8.6f,aperture));
            aperture=mix(aperture,4.59f+.54f*e.smile+.29f*round,resist*hiss);
            top-=arc*hiss*(man?.104f:.586f);
            float roll=round*(.42f+.58f*round)*seal*(1-.73f*e.tuck);
            float pad=ss(1.283f,.245f,q);
            float oo=e.speech*roll*(1-.244f*hiss)*(1-.752f*th);
            top-=(man?4.473f:3.914f)*oo*(.316f+.684f*pad);
            top-=e.speech*e.tuck*(man?.831f:1.521f)*pad*seal;
            float roundEdge=powf(sat(1-d*d),.56f)*ss(1,.954f,d);
            float diff=.686f*oo*(roundEdge-arc);
            top+=diff*aperture*.48f;
            arc+=diff;
            top+=oo*(.57f*bell(d/.338f)-.238f*bell((d-.611f)/.274f))*arc;
        }
        if(round>0){
            // A rounded vowel is a small soft ring: an ellipse, level at both ends, with no peak over the middle.
            float ring=ss(.15f,.62f,round)*plain(tip),oval=root(sat(1-d*d));
            float middle=top-.5f*aperture*arc;
            float level=mouthY-1.34f*e.jaw+1.63f*e.pout-(man?1.9f:1.5f)*ring;
            middle=mix(middle,level,.88f*ring*ss(1.6f,.9f,q));
            arc=mix(arc,oval,.95f*ring);
            top=middle+.5f*aperture*arc;
        }
        float gap=aperture*arc;
        if(detail)detail->seam(k<0?-d:d,arc,e.close,top,gap);
        return {q,arc,top,top-gap};
    }
    V faceColor(float x,float y,float c,float& recess)const{
        float a=fabsf(x),s=x<0?-1:1;
        float cheek=bell((a-43)/24,(y+25)/16);
        float tip=bell(x/15,(y+39)/11);
        float socket=bell((a-eyeX)/25,(y-2)/16);
        float under=bell((a-eyeX)/23,(y+11)/7);
        float shadow=bell((a-eyeX)/23,(y-browHeight(a,s)+6)/8);
        float hole=0;
        if(c>.29f&&a<39&&fabsf(y-tipY())<23){
            float wall=nostril(x,y,&hole);
            if(elder)hole=wall;
        }
        float wing=ss(elder?.19f:man?.323f:.308f,elder?.94f:man?.908f:.961f,hole);
        V col=complexion;
        if(elder)col*=1.f+V{.032f,-.057f,-.028f}*cheek+V{.067f,-.083f,-.052f}*tip;
        float v=y-tipY();
        float wingEdge=(a-(elder?22.9f:man?20.32f:15.23f)+.13f*v+.043f*sq(v+2.87f));
        col*=1-(elder?.164f:man?.09f:.079f)*bell(wingEdge/2.74f,(v+1.71f)/7.26f);
        if(!elder){
            float dome=bell(x/(man?13:9.5f),(v+.46f)/9.12f);
            float pad=bell((a-(man?16.98f:12.17f))/(man?6.06f:4.39f),(v+.07f)/6.47f);
            float base=bell((a-(man?10.51f:8.32f))/(man?11.f:9.33f),(v+9.31f)/2.91f);
            col*=1+.018f*dome+.015f*pad-.055f*base;
        }
        float ala=bell((a-(man?14.f:11.f))/5.36f,(v+4.13f)/5.54f);
        col*=1+V{.022f,-.096f,-.088f}*ala*(elder?1.f:.45f);
        if(elder)col*=1.f-.80f*V{.11f,.203f,.183f}*(socket+.43f*shadow+.17f*under);
        else{
            // A soft shade where the brow bone turns under. The light does the rest.
            col*=1.f-V{.045f,.066f,.064f}*shadow-V{.022f,.032f,.030f}*socket;
        }
        col=mix(col,rgb(elder?0x58241e:man?0x5a2a1e:0x7c3d30),wing*(elder?.982f:man?.90f:kid?.38f:.86f));      // a child's nostrils are only hinted at
        if(!elder){
            float local=x-(man?-.666f:.819f)*bell(x/16.f,(v+3)/10.f);
            float u=hypotf(local,.316f)/((man?1.203f:.954f)*(1+.035f*e.smile));
            float path=alarFold(u,v);
            float fold=bell(path/(man?1.11f:1.27f),(v+.715f)/7.12f);
            col*=1-(man?.1473f:.1634f)*fold;
            // Alar occlusion travels with the groove and the moving
            // rim. The interior of a nostril returns little surface light.
            float valley=bell(path/(man?1.2335f:1.7654f),(v+1.36f)/(man?7.5943f:5.3876f));
            float slit=ss(.206f,.924f,hole);
            recess=std::min(1.f,(man?.56f:.46f)*slit+(man?.30f:.20f)*valley);
            if(kid)recess*=.5f;
            col*=1-V{.071f,.102f,.11f}*narisRim(u,v);
        }
        col*=1-(elder?.113f:man?.139f:kid?.02f:.077f)*bell((a-(man?10:8))/6,(v+8.23f)/2.41f);
        col*=1+V{.037f,.029f,.014f}*bell(a/8,(v+.833f)/5);
        if(!elder){
            float bag=y+14.71f-.009f*sq(a-eyeX)-.047f*(a-eyeX)-2.78f*e.cheek;
            col*=1-V{.036f,.046f,.036f}*bell((a-29)/20,(bag+1.44f)/3.67f);
            float hook=glabella(a,y);
            float contraction=sat(.63f*e.knit+.44f*e.inner)*(kid?.2f:1.f);
            float yHook=y-(man?33.4f:25.71f);
            col*=1-(man?.17f:.10f)*contraction*bell(hook/2.1f,yHook/9.34f);
            float path=a-(man?21.4f:16.33f)+.533f*(y+(man?43:38))-1.72f*e.smile;
            col*=1-V{.075f,.105f,.10f}*(man?1.f:kid?.8f*ADA_SMILE:.8f)*e.smile*bell(path/3.4f,(y+(man?45:42))/10.64f);
            float line=foreheadLine(x,y);
            float weight=foreheadLift(x);
            col*=1-weight*(man?.11f:.045f)*bell(line/1.9f);
        }
        col*=1-(kid?0.f:.081f)*bell(x/14,(y+(elder?47:man?43:38))/4);
        if(elder){
            float stubble=ss(-51,-77,y-.31f*a)*(1-.63f*bell(x/20,(y+68)/12));
            stubble=std::max(stubble,ss(-29,-63,y)*ss(41,68,a));
            stubble=std::max(stubble,1.07f*bell(x/24,(y+MOUSTACHE+3.4f*sq(a/21))/4.2f));
            col=mix(col,rgb(0x9c8a79),.13f*stubble);
        }
        if(elder){
            col*=1-.085f*creasePattern(a,y);
            col*=1-.075f*bell((y+14-.0097f*sq(a-eyeX))/3.0f,(a-eyeX)/20);
            col*=1-.106f*bell((a-24+.48f*(y+49)+2.31f*e.smile)/2.61f,(y+58)/17);
            col*=1+V{.02f,.028f,.077f}*under;
        }
        if constexpr(!highDetail)return mix(complexion,col,ss(.05,.46,c));
        float nape=ss(-.218f,-.62f,c)*ss(-81.f,-58.f,y)*ss(-38.f,-56.f,y);
        V root=mix(complexion,baseBeard(),(man?.659f:.515f)*nape);
        return mix(root,col,ss(.05,.46,c));
    }
    // The leads' complexion on the resting face (complexion.hpp).
    static constexpr float ADA_BLUSH=.50f;
    V pigment(float x,float y)const{
        if(kid){
            // One round apple on each cheek and a touch on the nose, nothing under the eyes.
            float a=fabsf(x),lift=sat(.6f*e.cheek+.5f*e.smile);
            float apple=bell((a-44.f)/15.f,(y+38.f-3*lift)/21.f),tip=bell(x/12.f,(y-tipY()-1)/9.f);
            return 1.f+ADA_BLUSH*(apple+.7f*tip)*pigment::WARM+V{.026f,.030f,.030f}*bell(a/34.f,(y-42)/26.f);
        }
        V all=pigment::tone(man,x,y,eyeX,tipY(),sat(.6f*e.cheek+.5f*e.smile));
#ifdef JF_STAGE
        if(elder)all=1.f+(all-1.f)*V{.30f,.42f,.42f};   // under coloured stage lamps the same blush on dark skin is a patch
#endif
        return all;
    }
    static constexpr float STUBBLE=.36f;    // how dark the shade of the beard is in the skin
    struct Stubble {
        float jaw,moustache,chin;
        float density()const{return std::max(jaw,std::max(moustache,chin));}
    };
    // Where Felix's beard grows, on the resting face. It has no edge anywhere: it thins out over a finger's width
    // up the cheek and into the sideburn, and stays off the lips and a soft patch on either side of the chin.
    // film.metal draws the roots with the same map.
    Stubble stubble(float x,float y)const{
        float a=fabsf(x);
        float top=mouthY+9.41f-7.24f*powf(a/29.5f,2.53f),h=y-top;
        float shadow=ss(35,24,a)*ss(-7.f,-1.5f,h)*ss(9.f,1.5f,h)*(1-.35f*bell(x/1.6f));
        float corner=.80f*bell((a-30.f-.10f*(y+63))/6.5f,(y+66)/11.f);
        float soul=.70f*bell(x/8.f,(y+76.f)/3.f);
        float chin=std::max(.90f*ss(-73,-85,y)*ss(27,8,a),soul);
        float edge=-92.2f+.514f*a+.488f*(a-28)*ss(30,65,a);
        float cheek=ss(9.f,-8.f,y-edge);
        float burns=ss(57,71,a)*ss(-10,-42,y);
        return {std::max(burns,cheek),std::max(shadow,corner),chin};
    }
    Vertex skin(float theta,float y0,bool upperEye,bool upperLip)const{
        float c=cosf(theta);
        float sn=sinf(theta);
        float x=width(y0)*sn,y=y0;
        float xe=width(0)*sn, xm=width(mouthY)*sn;
        Eye o=orbit(xe);
        float edge=upperEye?o.upper:o.lower;
        Mouth m=lips(xm);
        float seam=upperLip?m.top:m.low;
        float eyeRamp=ss(33,0,fabsf(y0))*ss(1.56f,1.15f,o.d)*ss(.15,.48,c);
        float oralRamp=ss(34,0,fabsf(y0-mouthY))*ss(1.72f,1.03f,m.q)*ss(.15,.48,c);
        if(upperLip){
            // A smile lifts the alae a little, without also drawing the
            // columella and upper lip into the same upward-facing wedge.
            float alar=ss(11.1f,22.9f,y0-mouthY)*ss(25,11,fabsf(x));
            oralRamp*=1-.675f*alar;
        }
        // Spread changes at the corners into the cheek over the first
        // few loops. A deformed lower lip otherwise leaves a vertical
        // crease all the way down to the chin on an open vowel.
        float purse=sat(e.pucker+.685f*e.funnel);
        float soften=ss(0,12-4*purse,fabsf(y0-mouthY))*ss(.51f-.38f*purse,.97f-.374f*purse,m.q);
        if(oralRamp>0&&soften>0){
            float span=(6.5f+.76f*purse+3.f*beam(smile(x<0?-1.f:1.f)))*soften;
            float average=0;
            {
                // Four samples leave four faint copies of the corner in the cheek. Eight leave one soft fold.
                static constexpr P tap[]={{.12f,.165f},{.38f,.145f},{.66f,.110f},{1.f,.080f}};
                for(auto t:tap)for(float side:{-1.f,1.f}){
                    auto near=lips(xm+side*t.x*span);
                    average+=t.y*(upperLip?near.top:near.low);
                }
            }
            seam=mix(seam,average,soften*.94f);
        }
        float lidBlend=ss(0,11,fabsf(y0))*ss(.42f,1.09f,o.d);
        float eyelid=edge;
        if(eyeRamp>0&&lidBlend>0){
            float span=4.7f*lidBlend;
            auto l=orbit(xe-span),r=orbit(xe+span);
            eyelid=mix(edge,upperEye?.5f*(l.upper+r.upper):.5f*(l.lower+r.lower),.86f*lidBlend);
            if(kid||elder){
                // The leads have a fitted cage that irons out the corner of the eye. Without one, two samples leave
                // copies of the corner as thin creases below it. A dozen blur it away.
                static constexpr float tap[]={.110f,.105f,.092f,.074f,.054f,.035f,.030f};
                float average=tap[0]*(upperEye?o.upper:o.lower),total=tap[0];
                for(int i=1;i<7;i++)for(float side:{-1.f,1.f}){
                    auto near=orbit(xe+side*i*1.75f*lidBlend);
                    average+=tap[i]*(upperEye?near.upper:near.lower);total+=tap[i];
                }
                eyelid=mix(edge,average/total,lidBlend);
            }
        }
        y+=eyeRamp*eyelid+oralRamp*(seam-mouthY);
        x=mix(x,xe,eyeRamp);x=mix(x,xm,oralRamp);
        float z=contour(x,y0,c);
        if(oralRamp>0)z=mix(z,plane(x,y0),ss(.4f,.96f,c)*oralRamp);
        float recess=0;
        V col=faceColor(x,y,c,recess);
        if(!elder&&c>0)col*=mix(V{1,1,1},pigment(x,y0),ss(.08f,.431f,c));
        if(kid&&y0>-12){
            // Between the fringe and the hair swept up at the side the roots colour the skin: never a bare patch.
            static constexpr P roots[]={{0,54},{.55f,51},{.8f,45},{1.f,31},{1.2f,14},{1.33f,0},{1.5f,-4},{pi,-8}};
            float edge=profile(roots,fabsf(theta))+1.6f*sinf(23*theta)+1.1f*sinf(57*theta+1);
            col=mix(col,rgb(0x2b1d18),.96f*ss(-2.f,9.f,y0-edge));
        }
        if(who==FELIX&&y0< -7&&c>-.31f){
            auto bed=stubble(mix(x,xm,ss(-92,-65,y0)*ss(-26,-43,y0)),y0);
            col=mix(col,baseBeard(),STUBBLE*std::max(bed.jaw,std::max(.80f*bed.moustache,bed.chin))*ss(-.31f,.027f,c));
        }
        float wet=0;
        float r=.57f;
        if(eyeRamp>.001f){
            z=lid(x,y,z,edge,upperEye,o);
            // Fade the shadow of the tarsal plate into the bone. The outer
            // corner rises subtly with a smile.
            float arc=ss(1.29f,.92f,o.d);
            col*=1-(elder?1.f:.55f)*V{.066f,.117f,.094f}*arc*bell((y-edge-(upperEye?1.6f:-1.38f))/(upperEye?3.47f:1.64f));
            float d=fabsf(y-edge);
            float lid=ss(1.14f,.94f,o.d);
            // The lash line, then the crease where the lid folds under the brow: soft, warm, never a drawn line.
            col*=1-(upperEye?V{.20f,.27f,.27f}*(man?.8f:1.f):V{.045f,.075f,.065f})*lid*bell(d/(upperEye?1.35f:1.f));
            if(upperEye){
                float fold=d-.39f*o.q+1.18f*sq(o.q)-(elder?5.9f:kid?ADA_FOLD:5.3f);
                col*=1-(kid?.7f:1.f)*V{.125f,.175f,.165f}*lid*bell(fold/1.55f)*(1-.85f*e.blink);
                col*=1+V{.030f,.030f,.026f}*lid*bell((fold+2.6f)/1.7f);      // the light on the roll of the lid
                r-=.05f*lid*bell((fold+2.6f)/1.7f);
            }else{
                // The wet edge of the lower lid is a thin, paler, pinker strip.
                col=mix(col,rgb(elder?0x8f5b48:kid?0xd9927a:man?0xb27a62:0xc98a78),lid*.38f*bell((d-.25f)/.80f));
                r-=.07f*lid*bell((d-1.f)/1.4f);
            }
        }
        if(oralRamp>.001f){
            float d=fabsf(y-seam);
            float bow=(man?.831f:.837f)*bell((m.q-.317f)/.329f)-.323f*bell(m.q/.211f);
            if(!man)bow+=CUPID*(.95f*bell((m.q-.25f)/.165f)-.95f*bell(m.q/.15f))*(1-.6f*sat(e.smile))*(1-purse);
            float w=(upperLip?4.91f+bow:6.47f+.39f*bell((m.q-.34f)/.364f)+(man?0.f:.85f*(1-.5f*sat(e.smile))*(1-purse)))
                *(1-.24f*e.press-.143f*e.smile+(-.06f)*e.pucker)*(elder?1.22f:kid?1.12f:man?.92f:1.f);
            if(upperLip)w*=man?1.112f+.096f*e.smile:1.09f+.065f*purse;
            else w*=man?1.021f:1.10f-.048f*purse;
            float shape=powf(sat(1-m.q*m.q),mix(man?.826f:.621f,.72f,purse*plain(smile(x<0?-1.f:1.f))));
            float outline=shape;
            const float ringed=purse*plain(smile(x<0?-1.f:1.f));
            if(ringed>.02f){
                // The red of a rounded mouth is an oval round an oval: thick at the sides as well, with no points.
                auto center=lips(mouthCenter());
                float whole=(w+.5f*(center.top-center.low))*powf(sat(1-m.q*m.q),.56f);
                outline=mix(shape,std::max(0.f,whole-.5f*(m.top-m.low))/w,ss(.12f,.62f,ringed));
                shape=mix(shape,outline,.45f)*(1-.75f*ringed*ss(.72f,1.f,m.q));   // and its rim melts into the cheek
            }
            float lip=ss(w*outline+(man?1.76f:1.65f),w*outline-(man?.78f:.85f),d)*ss(1.1f,.92f,m.q);
            float roll=bell((d-w*.42f)/(w*.889f));
            const float inset=.246f*purse;
            float corner=bell((m.q-1.f+inset)/(.143f-.07f*purse),d/(2.62f-1.24f*purse));
            float push=POUT*(4.56f*e.pucker+2.18f*e.funnel);
            z+=push*bell(m.q/.94f,d/10.f);
            z+=purse*(1.03f*bell((m.q-.61f)/.28f,d/5.f)-.26f*bell((m.q-1.13f)/.196f,d/5.9f));
            z+=shape*((upperLip?(man?3.69f:4.09f):(man?3.81f:4.24f))*(elder?1.f:man?.858f:.771f)*roll-.876f*bell(d/1.19f)
                -(upperLip?0.f:3.62f*e.tuck)*bell(d/5));
            z+=upperLip?.41f*bell(m.q/.22f,d/2.19f):.36f*bell((m.q-.28f)/.31f,d/1.96f);
            z+=.032f*sinf(x*2.57f+.96f*sinf(x*3.91f)+.18f*d)*lip;
            z-=(.961f-.514f*purse)*corner+.98f*e.smile*(kid?ADA_SMILE:1.f)*bell((m.q-1.09f)/.19f,(d-3)/6);
            // A shallow crease flattens where the lower lip turns in.
            // The central cushion and the two side lobes roll differently.
            z-=lip*(upperLip?(man?.201f:.087f):(man?.37f:.427f));
            float line=bell((d-w*.44f)/(w*.65f));
            z+=line*lip*(upperLip?.69f*bell(m.q/.22f):
                 .53f*bell((m.q-.26f)/.228f)-.204f*bell(m.q/.15f));
            z+=.042f*sinf(x*4.378f+d*.764f)*line*lip;
            z-=.297f*bell((d-w-2.3f)/2.1f)*shape*(upperLip?.27f:.98f);
            // The corner pinches the cheek into a short raised fold.
            // Stays outside the sealed edge during a round vowel.
            {
                float pull=sat(smile(x<0?-1.f:1.f)*1.12f);
                float valley=bell((m.q-1.139f-.015f*d)/.123f,(d-1.13f)/5.31f);
                float volume=bell((m.q-1.302f-.024f*d)/.16f,(d-2.88f)/9.25f);
                float weight=ss(.021f,.718f,pull)*(1-.95f*purse)*(kid?ADA_SMILE:1.f);
                z+=weight*(1.24f*volume-.774f*valley);
                float recess=bell((m.q-1)/.291f,d/8.613f);
                float turn=bell((m.q-.841f)/.32f,d/8.052f);
                z-=(kid?.7f:1.f)*((man?2.73f+.40f*e.smile:2.793f)*(1-.42f*pull)*recess+(man?.237f:.41f)*turn)*(1-.86f*purse);
                col*=1-weight*(.09f*valley-.029f*volume);
            }
            V shade=vermilion*(upperLip?.926f:1.12f);
            {
                shade=mix(shade,col,man?.154f:.111f);
                shade*=upperLip?(man?.863f:.992f):(man?1.033f:1.112f);
                if(kid&&upperLip)shade*=ADA_LIP;
                if(elder&&upperLip)shade*=V{1.30f,1.44f,1.47f};     // it lies in the shade of the moustache; less red, or it reads as painted
                if(man&&upperLip){
                    float shelf=bell((d-w*shape+.16f)/1.53f)*ss(.974f,.549f,m.q);
                    shade+=shelf*V{.032f,.015f,.007f};
                }
                if(man){
                    shade*=1-V{.031f,.066f,.074f}*bell(m.q/.47f);
                    shade*=1+V{.083f,.093f,.061f}*bell((m.q-.83f)/.22f);
                }
                if(upperLip){
                    float ridge=bell((d-w*shape-.69f)/1.34f)*ss(.996f,.613f,m.q);
                    col*=1+ridge*(man?V{.283f,.274f,.215f}:V{.113f,.117f,.109f});
                    float split=bell((m.q-.202f)/.121f,(d-3.67f)/2.316f);
                    z+=.177f*split;
                }else{
                    col*=1+ss(.93f,.67f,m.q)*bell((d-w*shape-.31f)/1.77f)*V{.093f,.071f,.052f};
                    shade*=1+V{.036f,.051f,.052f}*bell((d-3.3f)/2.03f);
                }
                // The two lips of a rounded mouth are one ring: one colour where they join at the sides.
                shade=mix(shade,mix(vermilion*(man?.95f:1.04f),col,.13f),ringed*ss(.50f,.88f,m.q));
            }
            col=mix(col,shade,lip*.96f);
            col*=1.f-((man?.194f:.181f)-.124f*purse)*corner-.411f*(1-.55f*beam(smile(x<0?-1.f:1.f)))*ss(1.04f-.286f*purse,.91f-.229f*purse,m.q)*bell(d/.79f);
            col*=1.f+.069f*lip*bell((d-2.75f)/1.24f)*(upperLip?.22f:1.f);
            r=mix(r,upperLip?.49f:.396f,lip);
            if constexpr(highDetail)wet=lip*(.71f+.29f*bell(d/(upperLip?2.13f:3.97f)));
        }
        float v=y0-tipY();
        float center=bell(x/(man?9.76f:8.83f),(v+2.31f)/5.67f)*ss(.81f,.97f,c);
        if(elder)y-=center*(man?.71f:.12f);
        else{
            float base=bell(x/(man?8.85f:7.21f),(v+7.24f)/5.71f)*ss(.76f,.93f,c);
            // The tip and septum have different pitches. A small alar lift
            // spreads into the bridge on a smile without pulling the tip.
            float wing=bell(v/9.43f,(fabsf(x)-16)/6.71f)*ss(.71f,.919f,c);
            float bridge=ss(.75f,.944f,c)*bell(v/13.7f,x/20.6f);
            y+=(man?1.8671f:.95f)*center-(man?1.6756f:.85f)*base;
            y+=((man?1.8153f:-.7189f)+(man?.878f:-.905f)*e.smile)*wing;
            y+=(man?.218f:-.104f)*ss(.75f,.949f,c)*bell(v/13.6f,x/25.f)+(man?-.0313f:.9159f)*bridge;
            x+=bridge*((man?.1227f:.2436f)+(man?-.0953f:.6459f)*e.smile)+tanhf(x*.28f)*wing*(man?.5639f:-.5503f);
            z+=bridge*(man?.4946f:-.3956f)+wing*((man?-.4805f:-.2395f)*e.smile+(man?-.127f:-.3211f)*e.jaw);
        }
        float follow=ss(mouthY,-101,y0)*mix(ss(-.77,.42,c),1.f,ss(-86,-109,y0));
        float depth=ramp(mouthY,-113,y0);
        // Spread the shorter lower third across the full distance to
        // the chin. Keep the vermilion and the biting edges coincident.
        if(man&&!elder)y+=5.54f*sq(depth);
        else if(!man){
            // Increase the compression gradually, then maintain a
            // constant slope towards the chin. A second change of slope
            // would leave a shelf across the underside in profile.
            float d=depth*(113+mouthY);
            y+=.4567f*(d-10.2f*(1-expf(-d/10.2f)));
        }
        if(!elder&&y0< -32){
            // Mark the lower edge of the mandible in sagittal section.
            // It turns up below the ear. Roll a little width out over
            // the angle, then round back into the floor of the mouth.
            float hinge=ss(8.f,-26.f,z);
            float ridge=y0+100.35f+.446f*(z-54.5f)-7.321f*hinge;
            float plane=(kid?.3f:1.f)*ss(-32.f,-66.f,y0)*ss(-113.f,-104.f,y0)*ss(67,39,z);      // a child has no jaw line yet
            float radial=bell((ridge-7.1f)/14.f)*(man?1.944f:1.128f);
            float lower=ss(4,-15,ridge)*(man?4.18f:2.49f);
            float behind=hinge*(man?4.73f:3.62f);
            x+=plane*sn*(radial-lower-behind);
            y+=plane*((man?2.33f:2.57f)*hinge+lower*.18f-1.178f*bell((z-23)/25));
            if(man){
                float slope=ss(-50,-84,y0)*ss(-113,-99,y0);
                y-=slope*1.08f*bell((z-29)/25);
            }else{
                // June has a higher jaw hinge and a shorter body of
                // the mandible. Let the underside slope up behind the
                // mental pad. No lift at the chin pole or lip corners.
                float lift=ss(-46,-86,y0)*ss(-113,-97,y0);
                y+=lift*(3.57f*bell((z-24.1f)/30.52f)+1.17f*ss(52.f,5.f,z));
                x-=sn*ss(-113,-91,y0)*ss(-32,-64,y0)*
                    (.44f+.577f*ss(.74f,.36f,c));
            }
        }
        // The mental pad curls under the chin. Carry its lowest
        // point forwards without projecting the lower lip.
        if(!elder)z+=(man?8.04f:8.95f)*ss(.372f,1.067f,depth)
            *(1-.72f*ss(-109,-87,y0)*ss(.28f,.972f,c));
        y-=follow*(jawDrop()+(elder?0.f:man?.17f:-.291f));
        z-=follow*e.jaw*3.5f;
        if(elder){
            float weight=grey(fabsf(x),y0)*ss(-.137f,.285f,c);
            // The chin is a pole. Give every meridian the same displacement
            // where it closes to keep a speaking silhouette watertight.
            float depth=weight*ss(-113,-104,y0);
            y-=6.23f*ss(-81,-113,y0);
            x+=3.41f*depth*sn;
            z+=3.73f*depth*c;
            // The skin takes the grey only where the hair stands close, or its edge would draw a line on the cheek.
            col=mix(col,rgb(0x65615f),weight*weight*.94f);
            col=mix(col,rgb(0x645a53),.88f*nape(theta,y0));
            r+=weight*.16f;
        }
        if(!man){
            // Her cheeks lift and round into two apples as she smiles.
            float s=x<0?-1.f:1.f;
            float lift=sat(.60f*smile(s)+.52f*e.cheek);
            float pad=bell((fabsf(x)-40.f)/(kid?21.f:17.f),(y0+(kid?47.f:27.f)-3.f*lift)/(kid?24.f:15.f))*ss(-.10f,.40f,c)*ss(-60,-40,y0);
            pad*=1-.99f*ss(-20,-4,y0)*ss(1.28f,.94f,o.d);
            x+=s*pad*APPLE*.85f*lift;z+=pad*APPLE*1.9f*lift;y+=pad*APPLE*1.5f*lift;
        }
        if(who==FELIX){
            // The malar eminence rolls towards the temple. When he
            // grins the buccal fat moves out under the cheekbone,
            // lifting the far contour as well as the central cheek.
            float s=x<0?-1.f:1.f;
            float lift=sat(.628f*smile(s)+.535f*e.cheek);
            float spread=ss(17,66,fabsf(x));
            float pad=spread*bell((y0+31.11f-1.57f*lift)/35.9f);
            // Ease around the orbit. A hard cutoff below the lid
            // would leave a second contour on the far cheek in profile.
            pad*=ss(-.28f,.33f,c)*ss(-80,-42,y0);
            pad*=1-.99f*ss(-26,-1,y0)*ss(1.28f,.94f,o.d);
            x+=s*pad*(2.28f+2.62f*lift);
            z+=pad*(1.46f+1.59f*lift);
            y+=pad*lift*.924f;
        }
        if(!elder&&y0<6.f){
            // Profile and three-quarter measurements constrain different
            // surfaces. Narrow the ramus independently from the angle
            // underneath it, keeping both lip boundaries in place.
            float chin=ss(-71,-111,y0);
            float jaw=ss(-34,-72,y0)*ss(-113,-99,y0);
            float facet=ss(-6,48,z);
            float cheek=bell((y0+36)/22);
            float rim=bell((y0+108)/12);
            float mandible=bell((y0+89)/15);
            float ramus=bell((y0+65)/18);
            float turn=(kid?.25f:1.f)*ss(.38f,.89f,fabsf(sn))*sn*ss(-113,-108,y0)*ss(6,-21,y0);
            x-=turn*(.42f*cheek+(man?.593f:.849f)*rim+(man?2.711f:1.392f)*mandible
                       +(man?1.338f:2.058f)*ramus+jaw*mix(man?-1.18f:.74f,man?2.57f:.18f,facet));
            float lift=bell((z+4)/22);
            float front=bell((z-55)/20)*ss(-78,-101,y0)*ss(-113,-102,y0);
            y+=chin*((man?-.48f:-.621f)+(man?.96f:2.91f)*(e.jaw-.26f))
                +jaw*((man?-.34f:2.357f)*lift-(man?3.46f:2.73f)*bell((z-27)/21))
                -(man?2.097f:.181f)*front;
            z-=(man?2.368f:1.51f)*chin;
            // Round the underside into the mental prominence. The
            // leading plane flattens a little in a lip compression.
            float base=ss(-81,-105,y0)*ss(-113,-108,y0);
            float pad=bell((y0+94)/10)*ss(24,69,z);
            float outer=ss(0,.79f,fabsf(sn));
            y+=base*((man?.476f:.301f)*outer-.276f);
            z+=pad*(man?.798f:.563f)*(1-.47f*sat(e.press));
            z+=ss(6,-21,y0)*ss(.36f,.81f,c)*ss(.33f,.71f,fabsf(sn))*
                ((man?1.04f:.58f)*bell((y0+22)/16)+(man?.26f:-.968f)*bell((y0+46)/24));
        }
        if(!elder&&y0<-8){
            // In profile the foremost point of the chin is well above
            // its lowest point. Fit the mental pad, the floor underneath
            // and the angle above the throat separately. The smoothstep
            // at the bottom collapses each section to a single pole.
            float a=fabsf(sn),J=e.jaw-.23f;
            float lower=ss(-113,-103,y0);
            float side=sn*ss(-113,-108,y0)*ss(-30,-62,y0);
            float middle=ss(.24f,.95f,c);
            float forward=ss(-.07f,.82f,c);
            float mental=ss(.45f,.97f,c)*ss(-61,-79,y0)*lower;
            float floor=ss(-65,-79,y0)*lower;
            float base=ss(-71,-113,y0);
            float upper=sn*ss(.42f,.94f,a);
            float angle=bell((y0+83)/15);
            float span=bell((y0+101)/13);
            float temporal=bell((y0+32)/21)*ss(-8,-31,y0);
            float jawEnd=bell((y0+104)/8)*a*a;
            float throat=bell((y0+87)/13)*(1-forward);
            float pad=mental*bell((y0+94)/15);
            float fold=middle*lower*bell((y0+78)/10)*ss(-64,-73,y0);
            if(man){
                x+=side*(.148f*span-.305f*angle-.19f*sq(forward)*bell((y0+95)/15))
                    -.282f*upper*temporal+base*(-.581f+.132f*e.smile-.24f*e.frown);
                y+=base*(.418f+.647f*e.smile-.387f*e.frown)
                    -1.07f*side*ss(-54,-78,y0)+floor*(.803f-.401f*forward)
                    +lower*(.442f*throat-.239f*jawEnd)+.19f*mental;
                z+=base*(2.862f-.524f*e.smile-.389f*J+.229f*e.frown)
                    +floor*(1.087f-.876f*forward)+1.424f*pad+.856f*fold;
                // Ease the lower lip into the depression above the
                // chin. Retain the depth of the inner seal against teeth.
                float oral=middle*bell((y0+61)/11)*ss(-44,-54,y0);
                z+=oral*(1.436f-.972f*bell((y0-mouthY)/4.37f));
                // Round the area below the nose into the upper lip.
                z+=middle*ss(-45,-54,y0)*bell((y0+55)/6.18f)*.81f;
            }else{
                x+=side*(-.292f*span-.387f*angle-1.09f*ss(.42f,.94f,a)*bell((y0+59)/18))
                    -.226f*upper*temporal+.613f*sn*mental
                    +base*(.277f*e.smile-.302f*J);
                y+=base*(-.19f+.098f*J-.146f*e.smile+.36f*e.frown)
                    +floor*(-.307f+.384f*forward)
                    +lower*(.659f*throat-.451f*jawEnd)-.122f*mental;
                z+=base*(.254f*e.smile-.161f*J-.192f*e.frown)
                    +.937f*pad+.527f*fold+.46f*side*sn*bell((y0+86)/15)
                    +floor*(.199f+.171f*sn*middle);
            }
        }
        // Settle the cheek pad on the zygomatic arch after a turn.
        // Pin the edges of the eyelid, the nose and the lip seam.
        float drag=ss(.12f,.53f,c)*ss(-16,-28,y0)*ss(-62,-49,y0)
                   *bell((fabsf(x)-45)/19,(y0+33)/23);
        V pos=V{x,y,z}+tissue*drag;
        if(detail&&detail->surfaces&&fabsf(y0-mouthY)<10.f&&c>.15f){
            float t=(xm-mouthCenter())/std::max(1e-4f,mouthWidth()*lipOpening());
            pos+=ss(.15f,.48f,c)*detail->cushion(t,y0-mouthY,m.top-m.low,upperLip);
        }
        Vertex vert(pos,Paint(col,SKIN,r),Q{theta*78,y0,float(who+1)+.25f*(wet-recess),x});
        // Keep lash roots, nostrils and the vermilion border crisp in
        // the subsurface diffusion pass, while retaining soft cheeks.
        float local=bell((y-edge)/4)*eyeRamp+.96f*bell((y-seam)/6.8f)*oralRamp;
        local+=.88f*bell((y+(elder?45.f:man?42.1f:37.4f))/6.4f,x/16.f)*ss(.84f,.92f,c);
        if(!elder)local+=.637f*bell((fabsf(x)-(man?21.f:14.81f))/3.63f,(v+.19f)/8.16f)*ss(.67f,.89f,c);
        vert.c.w=1-.78f*sat(local);
        return vert;
    }
    static constexpr int sections=328,commissureSpans=186,liningSpans=12;
    static float meridian(float u){
        float a=u*2-1;
        return a*(1.206f+(pi-1.206f)*sq(sq(a)));
    }
    static float lipAngle(int i){
        return meridian(float(i+(sections-commissureSpans)/2)/sections);
    }
    // Round the eyes the leads' skin is young and soft. The lid, the bag, the cheek pad and the temple are separate
    // forms, and where they meet they leave small ridges that light finds and that read as wrinkles. Let the skin
    // relax over them: a few steps of diffusion of its depth, none at the lash line, less above the eye, where the
    // one crease of the lid belongs.
    static constexpr int RELAX=70;          // steps: about 2.5 mm of softness
    void relax(Mesh& g,size_t mid,size_t scalp,const vector<V>& rest)const{
        constexpr int nx=sections+1,seam=92,rows=seam+44;
        auto at=[&](int r,int i){return r<=seam?mid+r*nx+i:scalp+(r-seam)*nx+i;};
        vector<float> z(size_t(rows+1)*nx),w(z.size()),next;
        int low=rows,high=0;
        for(int r=0;r<=rows;r++)for(int i=0;i<nx;i++){
            V v=rest[at(r,i)-mid];
            size_t k=size_t(r)*nx+i;
            z[k]=v.z;
            float a=fabsf(v.x),out=(a-eyeX)/(a<eyeX?20.f:29.f),up=(v.y+4.f)/(v.y>-4.f?24.f:25.f);
            if(v.z<8||sq(out)+sq(up)>1)continue;
            Eye o=orbit(v.x);
            float dy=o.d<1?std::max(0.f,r>=seam?v.y-o.upper:o.lower-v.y):v.y-o.upper;
            float gap=hypotf(std::max(0.f,o.d-1)*eyeR,dy);
            w[k]=r==seam&&o.d<1?0:ss(.8f,3.8f,gap)*ss(1.f,.55f,sq(out)+sq(up))*(r>seam?mix(1.f,.45f,ss(1.35f,.95f,o.d)):1.f);
            if(w[k]>0){low=std::min(low,r);high=std::max(high,r);}
        }
        low=std::max(low,1);high=std::min(high,rows-1);
        // Past the two corners of the eye the lids are one skin again, but the upper is modelled thicker than the
        // lower, and the step between them drew a line out of each corner. Close it over a few millimetres.
        for(int i=1;i<nx-1;i++){
            V a=rest[at(seam,i)-mid],b=rest[scalp+i-mid];
            if(a.z<8)continue;
            float close=ss(.95f,1.04f,orbit(a.x).d),step=close*(b.z-a.z);
            if(fabsf(step)<1e-4f)continue;
            for(int r=low;r<=high;r++){
                size_t k=size_t(r)*nx+i;
                float near=bell((rest[at(r,i)-mid].y-a.y)/2.6f);
                if(near<.01f)continue;
                z[k]+=(r>seam?-.5f:.5f)*step*near;
                w[k]=std::max(w[k],1e-4f);
            }
        }
        next=z;
        for(int step=0;step<RELAX;step++){
            for(int r=low;r<=high;r++)for(int i=1;i<nx-1;i++){
                size_t k=size_t(r)*nx+i;
                if(w[k]>0)next[k]=z[k]+.55f*w[k]*(.25f*(z[k-1]+z[k+1]+z[k-nx]+z[k+nx])-z[k]);
            }
            z.swap(next);
        }
        auto move=[&](size_t j,float dz){g.v[j].p.xyz+=g.f.dir(V{0,0,dz});};
        for(int r=low;r<=high;r++)for(int i=1;i<nx-1;i++){
            size_t k=size_t(r)*nx+i;
            if(w[k]<=0)continue;
            float dz=z[k]-rest[at(r,i)-mid].z;
            move(at(r,i),dz);
            if(r==seam&&orbit(rest[at(r,i)-mid].x).d>=1)move(scalp+i,z[k]-rest[scalp+i-mid].z);
        }
        for(int r=low;r<=high;r++)for(int i=1;i<nx-1;i++){
            if(w[size_t(r)*nx+i]<=0)continue;
            V du=g.v[at(r,i+1)].p.xyz-g.v[at(r,i-1)].p.xyz,dv=g.v[at(r+1,i)].p.xyz-g.v[at(r-1,i)].p.xyz;
            Vertex &skin=g.v[at(r,i)];
            V face=unit(cross(du,dv));
            if(dot(face,skin.n.xyz)<0)face=-1.f*face;
            skin.n.xyz=face;
            if(r==seam&&orbit(rest[at(r,i)-mid].x).d>=1)g.v[scalp+i].n.xyz=face;
        }
    }
    size_t shell(Mesh& g)const{
        // Loops are cut at the canthi and the lip seal. Bias the sampling toward
        // creases at the corners, away from the back of the skull.
        constexpr int n=sections;
        const BrowShade shade(*this);
        vector<V> rest;rest.reserve(size_t(n+1)*(93+73));
        auto band=[&](float lo,float hi,int count,bool upperEye,bool upperLip){
            return g.patch(n,count,[&](float u,float t){
                float theta=meridian(u);
                float b=mix(t,.5f-.5f*cosf(t*pi),.61f);
                auto v=skin(theta,mix(lo,hi,b),upperEye,upperLip);
                shade(v);
                if(lo>=mouthY)rest.push_back(v.p.xyz);
                return v;
            },true);
        };
        auto chin=band(-112.999f,mouthY,54,false,false);
        auto mid=band(mouthY,0,92,false,true);
        auto scalp=band(0,107.999f,72,true,true);
        for(int i=0;i<=n;i++){
            auto weld=[&](int a,int b){
                auto &v=g.v[a+i],&w=g.v[b+i];
                if(len(v.p.xyz-w.p.xyz)<.002f){
                    V s=unit(v.n.xyz+w.n.xyz);v.n.xyz=s;w.n.xyz=s;
                }
            };
            weld(chin+54*(n+1),mid);weld(mid+92*(n+1),scalp);
        }
        relax(g,mid,scalp,rest);
        return mid+(sections-commissureSpans)/2;
    }
    static constexpr float IRIS=1.075f;     // the leads' irises, against their measured size
    P irisAxes()const{
        P axes=kid?P{ADA_IRIS,ADA_IRIS}:elder?P{8.818f,9.162f}:man?P{9.052f,8.923f}:P{8.842f,9.007f};
        axes=axes*IRIS;
        return detail?detail->radius(axes):axes;
    }
    float irisCenter(float side)const{
        float height=elder?.614f:kid?.55f:man?1.038f+.092f*side:2.014f+.198f*side;
        if(detail==movement.get()){
            float lift=man?-.583f+.312f*ss(.053f,.23f,e.gazeY):.297f;
            height+=lift;
        }
        return detail?height+detail->irisHeight(side):height;
    }
    float irisShift()const{return man?.286f:.186f;}
    float vergence()const{
        float separation=convergence+(man?2.274f:2.426f);
        return detail?separation+detail->convergence():separation;
    }
    float irisTravel()const{return man?26.059f:24.015f;}
    float verticalTravel()const{return elder?24.7f:man?28.867f:22.155f;}
    // ---- The brows ----
    // A brow is a few hundred fine hairs on a soft shade in the skin. There is no solid under them, so its edge is
    // wherever the hairs happen to end. Everything about its look is in these numbers and the three functions below.
    struct BrowLook {
        float half;      // half its height at the fullest point, mm
        float hair;      // length of a hair in the body, mm
        float fine;      // radius of a hair, mm
        int count;       // hairs in one brow (final films; drafts use 58%)
        float shade;     // how far the skin under it takes the colour of the hair, 0..1
        float stand;     // how far the hairs at the nose end stand up, radians
    };
    BrowLook browLook()const{
        return elder?BrowLook{5.0f,8.8f,.128f,1650,.46f,.92f}:kid?BrowLook{3.4f,5.8f,.104f,1500,.44f,1.0f}:
               man?BrowLook{5.10f,8.4f,.130f,1750,.66f,1.02f}:BrowLook{4.15f,7.4f,.112f,1900,.80f,1.0f};
    }
    // Height of the brow along its length (0 at the nose, 1 at the temple): a soft head, a full body, a thin tail.
    float browHalf(float t)const{
        static constexpr P hers[]={{-.05f,.68f},{.05f,.88f},{.18f,1.f},{.45f,1.f},{.65f,.90f},{.82f,.68f},{1.f,.40f},{1.1f,.28f}};
        static constexpr P his[]={{-.05f,.68f},{.05f,.84f},{.20f,1.f},{.45f,1.f},{.65f,.92f},{.82f,.74f},{1.f,.50f},{1.1f,.42f}};
        return browLook().half*profile(man?his:hers,t);
    }
    // How closely the hairs grow: thin at the head, so skin shows between them, close in the body, thin at the tail.
    float browGrowth(float t)const{
        if(who==JUNE)return (.10f+.90f*ss(-.05f,.19f,t))*(.16f+.84f*ss(1.05f,.82f,t));
        return (.12f+.88f*ss(-.03f,.24f,t))*(.10f+.90f*ss(1.02f,.70f,t));
    }
    V browPoint(float s,float t,float off=0)const{
        float start=man?12.1f:11.8f;
        float end=elder?56.411f:kid?53.f:man?53.8f:57.0f;
        float x=mix(start-1.78f*e.knit,end+s*.25f,t);
        float y=browHeight(x,s)+off;
        {
            // The head gathers and turns up first when the brow pulls into the glabella.
            float medial=ss(.30f,0,t);
            y+=.30f*ss(.42f,.931f,e.inner+.18f*e.knit)*medial;
        }
        return V{s*x,y,plane(x,y)+.35f};
    }
    void eyes(Mesh& g)const{
        for(float s:{-1.f,1.f}){
            // The visible corneal cap is sewn to the aperture. The iris moves
            // independently under it, with eyelid contact and a wet lower rim.
            auto point=[&](float q,bool top){
                float x=s*(eyeX+eyeR*q);Eye o=orbit(x);
                float y=top?o.upper:o.lower;
                return V{x,y,cornea(x,y)+(top?1.15f:.654f)};
            };
            // Keep topology stable through a blink. The covered cap
            // collapses under the join and stays behind the lashes.
            {
                g.patch(72,26,[&](float u,float t){
                    float q=2.06f*u-1.03f;
                    float x=s*(eyeX+q*eyeR);
                    auto o=orbit(x);
                    float y=mix(o.lower-.87f,o.upper+.87f,t);
                    float z=cornea(x,y)+.33f-2.06f*ss(.881f,.999f,e.blink);
                    float dx=x-s*eyeX,dy=y;
                    float ix=(dx-irisShift()-irisTravel()*e.gazeX+s*vergence())*(1+.083f*sq(q));
                    float iy=dy-verticalTravel()*e.gazeY-irisCenter(s);
                    V n=unit(V{dx/28+s*.21f,dy/28,1});
                    // The upper lid and its lashes lie across the top third of the ball and fade down it. The shade
                    // comes down with the lid. The lower lid only darkens the very edge.
                    float reach=std::clamp(.46f*(o.upper-o.lower),2.6f,kid?9.2f:8.2f);
                    float under=.62f*ss(o.upper+.1f,o.upper-.68f*reach,y)+.38f*ss(o.upper,o.upper-1.45f*reach,y);
                    float shade=(.06f+.94f*under)*(.62f+.38f*ss(o.lower-.25f,o.lower+2.1f,y));
                    shade*=elder?.80f:kid?.93f:1.f;         // on a darker face the same white would stare
                    P uv=detail&&detail->orbit.active?detail->orbit.irisUV(s,irisAxes(),ix,iy):P{ix/irisAxes().x,iy/irisAxes().y};
                    Vertex surface(V{x,y,z},Paint(0xfcece0,EYE,(man?.252f:.218f)+s*.002f),
                        Q{uv.x,uv.y,shade,q},n);
                    surface.c.w=pupil+(man?.038f:-.039f);
                    return surface;
                },false,s);
            }
            for(bool top:{false,true}){
                // Above, the roots of the lashes: a soft dark brown line, hair-thin at the tear duct and fuller
                // toward the temple. Below, no line at all: only the flesh-coloured edge of the lid.
                Paint liner(top?(elder?0x4a2a22:kid?0x2c1a15:man?0x3a2119:0x2b1712):(elder?0x7d4e3e:kid?0xb5735f:man?0x7d4c3b:0x8b5344),top?MATTE:LIP,top?.70f:.34f);
                g.tube(62,9,[&](float t){
                    float q=t*2-1;
                    V p=point(q,top);
                    float taper=powf(std::max(0.f,sinf(t*pi*.999f)),.55f);
                    float weight=elder?.42f:kid?.74f:man?.62f:LASHLINE;
                    float grow=who==JUNE?.40f+.86f*ss(-.86f,.46f,q)-.22f*ss(.74f,1.f,q):.34f+.92f*ss(-.80f,.72f,q);
                    float radius=.10f+taper*(top?weight*grow:.30f);
                    if(top){
                        // It sits on the front edge of the lid, where lashes grow.
                        p.y+=(who==JUNE?.62f:.42f)*radius*(1-e.blink);
                        if(who==JUNE)p.y+=.30f*ss(.40f,1.f,q);
                        p.z=cornea(p.x,p.y)+LID;
                    }else p+=V{0,-.05f*(1-e.blink)*ss(1,.62f,fabsf(q)),.10f};
                    return four(p,radius);
                },liner,Y,top?.80f:.80f);
            }
            // The upper lid has a thickness: a strip of skin from the lashes back to the wet ball.
            g.patch(60,3,[&](float u,float t){
                float q=mix(.985f,-.985f,u),x=s*(eyeX+eyeR*q);
                float y=orbit(x).upper+mix(.12f,-.10f,t);
                return Vertex(V{x,y,cornea(x,y)+mix(LID-.05f,.36f,t)},Paint(mix(complexion*V{.80f,.66f,.62f},complexion*V{.62f,.46f,.42f},t),LIP,.42f));
            },false,-s);
            // Water line, small caruncle and the outward sweep of the
            // upper lash line. Keep their ends anchored to the canthi.
            {
                // A concave strip from the lid margin back to the eye.
                // Preserve the inner canthus and follow the actual blink.
                g.patch(71,8,[&](float u,float t){
                    float q=1.89f*u-.959f;
                    float x=s*(eyeX+eyeR*q);
                    Eye o=orbit(x);
                    float pool=.63f+.48f*bell((q+.31f*s)/.5f);
                    float load=moisture*pool;
                    float h=((man?.553f:.714f)+.78f*load)*ss(.99f,.67f,fabsf(q))*(1-e.blink);
                    float y=mix(o.lower+.032f,o.lower+h,t);
                    float roll=1.443f-1.136f*sqrtf(t);
                    float z=cornea(x,y)+roll+.21f*load-2.1f*ss(.872f,.998f,e.blink);
                    return Vertex(V{x,y,z},Paint(0xb67b69,MENISCUS,.17f),Q{q,t,load,s});
                },false,s);
                if constexpr(highDetail){
                    // A shallow fold of conjunctiva seated between the wet
                    // margins, shrinking with the remaining gap during a blink.
                    g.patch(22,12,[&](float u,float t){
                        float q=-.998f+u*(.149f+.025f*sinf(pi*t)-.045f*t)*.81f;
                        float x=s*(eyeX+eyeR*q);
                        Eye o=orbit(x);
                        float base=mix(o.lower,o.upper,.023f+.977f*t);
                        float y=mix(base,o.lower,ss(.238f,1,u)*(.84f+.16f*u));
                        float mound=bell((u-.452f)/.35f,(t-.42f)/.423f);
                        float fold=bell((u-.728f-.05f*sinf(t*pi))/.116f);
                        float z=cornea(x,y)+.311f+.572f*mound+.163f*fold+.692f*(1-u)
                                 -1.41f*ss(.69f,.98f,e.blink);
                        V dye=mix(rgb(0x813b37),rgb(0xbb7166),.63f*mound+.31f*fold);
                        dye=mix(dye,rgb(0x9e6857),.62f);
                        return Vertex(V{x,y,z},Paint(dye,LIP,.289f));
                    },false,s);
                }else{
                    auto p=point(-.981f,false);
                    g.oval(p+V{s*.39f,.239f,-.089f},{1.28f,.88f*std::max(.015f,1-e.blink),.67f},Paint(0xa25752,LIP,.36f),14,9);
                }
            }
            lashes(g,s,point);
            brows(g,s);
        }
    }
    // The upper lashes: short at the tear duct, longest at the outer corner, where they sweep out and up in small
    // overlapping groups and read as a soft dark wing. The lower ones are few, fine and pale.
    static constexpr float LASHLINE=1.95f;  // June's upper lash line, thickest at the outer third: it carries her eyes in a wide shot
    static constexpr float LID=2.02f;       // how far the front edge of the upper lid stands off the ball, mm
    template<class Edge> void lashes(Mesh& g,float s,Edge point)const{
        struct Look {float reach,fine,wing;int upper,lower;};
        Look k=elder?Look{1.5f,.095f,.35f,34,12}:man?Look{1.6f,.100f,.55f,36,14}:kid?Look{4.0f,.120f,.80f,84,22}:Look{4.6f,.105f,1.f,104,24};
        const int upper=highDetail?k.upper:int(.62f*k.upper),lower=highDetail?k.lower:int(.62f*k.lower);
        const float fine=k.fine*(highDetail?1.f:1.3f),shut=sat(e.blink+.35f*e.droop);
        Dice rng{uint32_t(s>0?27:72)};
        // The wing: the lash line thickens toward the temple and leaves the lid in one tapering stroke, a little up,
        // with a shorter one parting from it. On a closed eye it lies down along the cheek.
        if(!man)for(int i=0;i<(kid?2:1);i++){
            static constexpr float FROM[]={.48f,.36f},REACH[]={5.6f,2.8f},LIFT[]={.44f,.60f},THICK[]={1.24f,.62f};
            const float body=kid?1.f:1.72f,point0=kid?.46f:.72f;       // hers is one solid stroke that ends in a point
            const float size=kid?.74f:1.f,out=size*REACH[i];
            V tip=point(.985f,true);tip.z=cornea(tip.x,tip.y)+LID;
            V d=unit(V{s,LIFT[i]*(1-1.7f*shut),.10f});
            g.tube(20,7,[&](float t){
                // First along the lid, then on past the corner of the eye; the two parts share a tangent.
                float along=1.75f*t,q=mix(FROM[i],.985f,std::min(1.f,along));
                V p=point(q,true);p.z=cornea(p.x,p.y)+LID;
                float past=std::max(0.f,along-1)/.75f;
                if(i==1)p=p+(.55f*out*ss(.25f,1.f,t))*V{.35f*s,(1-1.7f*shut),.25f};
                p=p+(past*out)*d+V{0,.42f*size*(1-e.blink)+.10f*out*past*past*(1-1.5f*shut),0};
                return four(p,size*body*THICK[i]*ss(-.05f,.45f,t)*powf(std::max(0.f,1-t),point0)+.02f);
            },Paint(kid?0x2a1914:0x23130f,HAIR,.80f),Y,.8f);
        }
        for(int i=0;i<upper;i++){
            float f=(i+.8f*rng())/upper;
            float q=.985f-1.80f*powf(f,1.22f);
            float outer=ss(-.35f,.95f,q),group=sinf(f*41.f+s);
            float reach=k.reach*(.22f+.78f*outer)*rng.range(.55f,1.10f)*(1-(man?.25f:.62f)*ss(.62f,.95f,q));
            // Out along the lid, up, and forward off the ball. A closing lid carries them down with it.
            float side=.22f+k.wing*(.92f*outer*outer+.22f*outer)-.50f*ss(-.1f,-.9f,q)+.20f*group+.13f*rng.sym();
            float rise=(.62f+.22f*outer)*(1-2.0f*shut)+.05f*rng.sym();
            V base=point(q,true),d=unit(V{s*side,rise,.80f-.20f*outer});
            base.z=cornea(base.x,base.y)+LID+.05f;base.y+=.25f*(1-e.blink);
            V curl=V{s*.10f*outer,.46f*(1-1.35f*shut),-.16f};
            g.tube(7,4,[&](float t){
                return four(base+reach*(t*d+t*t*curl),fine*(.80f+.35f*outer)*(1-.94f*powf(t,1.35f)));
            },Paint(elder?0x5a4a42:kid?0x2a1914:0x23130f,HAIR,.80f));
        }
        for(int i=0;i<lower;i++){
            float q=.93f-1.35f*powf((i+rng())/lower,1.2f);
            float reach=(man?.95f:1.55f)*rng.range(.65f,1.2f)*(.55f+.45f*ss(-.4f,.8f,q));
            V base=point(q,false),d=unit(V{s*(.30f+.75f*q),-.62f,.85f});
            g.tube(4,3,[&](float t){
                return four(base+reach*(t*d-.18f*t*t*Y),fine*.60f*(1-.92f*t));
            },Paint(0x5a3b30,HAIR,.80f));
        }
    }
    void brows(Mesh& g,float s)const{
        BrowLook look=browLook();
        const float length=len(browPoint(s,.92f)-browPoint(s,.05f))/.87f;
        const int count=highDetail?look.count:int(look.count*.58f);
        const float radius=look.fine*(highDetail?1.f:1.28f);
        // A frown bunches the skin below the plane the brow is drawn on. Find the skin itself, at a few places, and
        // seat the hairs on that.
        constexpr int N=20;
        float seat[N+1][3];
        for(int i=0;i<=N;i++)for(int k=0;k<3;k++){
            float t=mix(-.06f,1.12f,float(i)/N);
            V p=browPoint(s,t,(k-1)*1.2f*browHalf(t));
            float sine=p.x/width(p.y),row=p.y*.72f,z=p.z;
            for(int n=0;n<6;n++){
                V q=skin(asinf(std::clamp(sine,-.99f,.99f)),row,true,true).p.xyz;
                sine+=(p.x-q.x)/width(row);row=std::clamp(row+1.25f*(p.y-q.y),.5f,70.f);z=q.z;
            }
            seat[i][k]=z-p.z;
        }
        auto settle=[&](float t,float a){
            float x=std::clamp((t+.06f)/1.18f,0.f,1.f)*N,y=std::clamp(a/(1.2f*std::max(.05f,browHalf(t))),-1.f,1.f)+1;
            int i=std::min(N-1,int(x)),k=std::min(1,int(y));
            return mix(mix(seat[i][k],seat[i][k+1],y-k),mix(seat[i+1][k],seat[i+1][k+1],y-k),x-i);
        };
        // The seeds depend on nothing but the side, so every hair keeps its root and its length from frame to frame.
        Dice rng{uint32_t(s>0?911:4177)};
        for(int i=0;i<count;i++){
            float u=0,v=0;
            for(int k=0;k<24;k++){
                u=rng.range(-.015f,.985f);v=.80f*rng.sym()+.26f*rng.sym();
                if(rng()<browGrowth(u)*(1-.45f*sq(v)))break;
            }
            // Near the nose the hairs stand and fan. Further out the lower ones sweep up and over and the upper
            // ones down, and they meet in the tail.
            float head=ss(.24f,-.01f,u),body=ss(.62f,.10f,u);
            float angle=mix(.12f+.34f*body-(.27f+.10f*body)*v,look.stand-.16f*v,head)+.15f*rng.sym();
            float reach=look.hair*rng.range(.70f,1.18f)*(1-.30f*head)*(1-.40f*ss(.66f,1.f,u));
            float bend=rng.range(.05f,.34f)*(1+.8f*head),lift=rng.range(.10f,.52f),out=rng.range(.9f,1.12f);
            float r=radius*rng.range(.72f,1.22f),tone=rng.range(.66f,1.42f);
            float along=reach*cosf(angle)/length,up=reach*sinf(angle);
            auto start=g.v.size();
            g.tube(6,4,[&](float t){
                float q=u+along*t*(1+.30f*bend*t);
                float height=browHalf(q),low=v*browHalf(u);
                // It runs up from its root and lays over; the edge of the brow holds it, softly.
                float a=low+up*(t-bend*t*t),limit=out*height*(1.f+.42f*head);
                a=limit*tanhf(a/std::max(.05f,limit));
                V p=browPoint(s,q,a);
                p.z+=settle(q,a)+.06f-.14f*sq(1-t)+(lift+.22f*height*root(1-std::min(1.f,sq(a/std::max(.05f,1.25f*height)))))*sinf(pi*std::min(1.f,.18f+.66f*t));
                return four(p,r*(.50f+.50f*ss(0,.28f,t))*(1-.90f*t*t));
            },Paint(brow*tone,HAIR,.74f),Y,.86f);
            // The renderer knows a brow by this chart (film.metal): height across it, then place along the hair.
            for(size_t j=start;j<g.v.size();j++)g.v[j].uv.x=(man?-8.f:-4.f)+v;
        }
    }
    // The shade of the hair in the skin below it, laid on the posed face so that it moves with the hairs.
    struct BrowShade {
        static constexpr int N=40;
        const Head& h;
        BrowLook look;
        P line[2][N+1];
        BrowShade(const Head& head):h(head),look(head.browLook()){
            for(int k=0;k<2;k++)for(int i=0;i<=N;i++){
                V p=h.browPoint(k?1.f:-1.f,mix(-.08f,1.08f,float(i)/N));
                line[k][i]={fabsf(p.x),p.y};
            }
        }
        void operator()(Vertex& v)const{
            float x=fabsf(v.p.x),y=v.p.y;
            const P* l=line[v.p.x>0];
            if(v.p.z<20||y<4||y>52||x<l[0].x||x>l[N].x)return;
            int i=0;
            while(i<N-1&&l[i+1].x<x)i++;
            float f=sat((x-l[i].x)/std::max(1e-3f,l[i+1].x-l[i].x));
            float t=mix(-.08f,1.08f,(i+f)/N),d=fabsf(y-mix(l[i].y,l[i+1].y,f))/(h.browHalf(t)+.35f);
            float w=look.shade*h.browGrowth(t)*ss(1.30f,.25f,d)*ss(-.08f,.05f,t)*ss(1.08f,.92f,t);
            v.c.xyz=mix(v.c.xyz,h.brow*1.05f,w);
        }
    };
    void oral(Mesh& g)const{
        // Repeat the actual lip boundary, including the animated pout.
        // At a grazing angle a separate oval leaves a strip of daylight
        // behind the lip. Both rolls end on the same dark back wall.
        constexpr int spans=commissureSpans;
        std::array<V,spans+1> seam[2];
        for(int i=0;i<=spans;i++){
            float angle=lipAngle(i);
            for(int s:{0,1}){
                V p=skin(angle,mouthY,false,s!=0).p.xyz;
                // The aperture ends at the commissures. Sink excess
                // material into the cheeks beyond those two vertices.
                p.z-=5.7f*ss(1.021f,1.28f,lips(p.x).q);
                seam[s][i]=p;
            }
        }
        auto fold=[&](int i,int s,float t){
            V p=seam[s][i],other=seam[1-s][i];
            float seal=sat(fabsf(p.y-other.y)/2.6f);
            float inward=ss(0,.28f,t);
            p.y+=(s?1:-1)*seal*(.34f*inward+2.69f*t*t-.14f*sinf(9*t));
            p.z=mix(p.z,(p.z+other.z)*.5f,inward)-t*(24.8f+.0049f*sq(p.x));
            return p;
        };
        g.patch(spans,2,[&](float u,float t){
            int i=lroundf(u*spans);
            V p=mix(fold(i,0,1),fold(i,1,1),t);
            return Vertex(p,Paint(rgb(0x340c18)*(1-.36f*t),LIP,.95f),Q{u,t,-8,1},Z);
        });
        for(int s:{0,1}){
            g.patch(spans,liningSpans,[&](float u,float v){
                float t=.41f*v+.59f*v*v;
                V p=fold(lroundf(spans*u),s,t);
                if(detail&&detail->surfaces)p=detail->bite.move(s?Articulation::Bite::UpperLip:Articulation::Bite::LowerLip,p,t);
                // The cheek just inside each corner of a smile catches the light: a soft red shadow, not a black point.
                V deep=rgb(0x39131e);
                deep=mix(deep,vermilion*INNER,ss(.26f,.47f,fabsf(u-.5f))*beam(smile(u<.5f?-1.f:1.f)));
                V tissue=mix(vermilion*.76f,deep,ss(.011f,.42f,t));
                return Vertex(p,Paint(tissue,LIP,.56f),Q{u*108,t*27,-8,t});
            },false,s?-1:1);
        }
        // Each crown has its own curvature, incisal edge, interdental
        // seam and occlusion under the lip. Lower roots recede with
        // the jaw instead of crossing the skin on a wide vowel.
        float round=sat(e.pucker+.69f*e.funnel);
        float jaw=e.jaw*(1-.64f*e.tuck);
        float upper=mouthY-(man?2.13f:2.87f)
                   +round*(6.82f-3.31f*e.smile)+.44f*e.smile-.32f*e.tuck;
        float lower=mouthY-(man?4.68f:2.83f)
                   -(man?10.29f:8.73f)*jaw-.27f*e.tongue+1.31f*e.lower-2.99f*round;
        {
            // The upper incisors stay fixed to the maxilla. Reveal
            // less of the lateral crowns as the smile opens. The lower
            // row is visible as a separate crescent on spread vowels.
            float grin=ss(.05f,.731f,e.smile);
            float stretch=ss(.083f,.517f,e.lift+.93f*e.lower+.37f*e.stretch);
            float wide=ss(.166f,.473f,jaw);
            float oo=ss(.316f,.898f,round);
            upper+=man?.644f+.576f*grin-.281f*wide-.36f*stretch+2.21f*oo:
                       -.341f+.20f*grin+1.12f*stretch+.471f*wide;
            upper+=oo*ss(.28f,.61f,jaw)*1.36f;
            lower+=(man?.78f:1.636f)*bell((jaw-.277f)/.33f)
                   +(man?2.36f:2.82f)*ss(.109f,.736f,jaw)
                   +(man?.37f:1.12f)*stretch;
            lower+=man?2.21f*grin*bell((jaw-.402f)/.226f):
                        .016f-3.47f*wide-3.91f*oo+1.459f*bell((jaw-.294f)/.123f);
            lower-=man?.287f+.913f*jaw+.25f*wide-.136f*grin:
                       .415f+1.291f*jaw+.384f*wide+.146f*stretch+.971f*grin;
            // The two rows separate first at the middle, with a
            // narrow glimpse of the lower laterals on a spread vowel.
            if(!man){
                lower+=.654f*ss(.398f,.479f,jaw)*(1-oo);
                // Front teeth begin to part a fraction before the
                // cheek and the lower lip descend on a spread vowel.
                float open=ss(.175f,.267f,jaw)*ss(.451f,.302f,jaw)*(1-grin)*(1-oo);
                upper+=.037f*open-.363f*stretch*ss(.266f,.163f,jaw);
            }else{
                upper+=.151f*ss(.34f,.143f,jaw)-.164f*grin+.574f*grin*wide;
                lower+=.913f*ss(.283f,.472f,jaw)*(1-grin)*(1-oo);
            }
            // Measure the incisal edge separately from the lip seam.
            // Narrow gaps on strong dental sounds. The gingival edge
            // remains behind the lip when the lower jaw drops.
            if(!man){
                float seal=ss(.25f,.124f,jaw);
                float raise=ss(.38f,.79f,e.smile);
                upper-=.367f+.227f*ss(.33f,.17f,jaw)-.278f*raise-.141f*seal;
                lower+=.248f*ss(.119f,.297f,jaw)*ss(.716f,.438f,jaw);
            }else{
                float breath=ss(.058f,.31f,jaw)*ss(.654f,.36f,jaw);
                upper+=.641f*wide*grin-.449f*breath*(1.f-.43f*grin);
                lower-=.91f*grin*wide;
            }
            float contact=ss(.868f,.43f,e.lift)*ss(.094f,.24f,jaw);
            if(man){
                // Parted lower incisors follow the edge of the lip as
                // the jaw opens. Allow more of the upper row on a grin.
                upper-=.48f*grin*bell((jaw-.43f)/.212f)+.46f*oo*wide;
                upper+=(.42f+.426f*ss(.821f,.983f,e.smile))*grin*ss(.43f,.781f,jaw);
                upper-=1.02f*ss(.47f,.73f,jaw)*ss(.086f,.202f,round)*ss(.671f,.281f,round);
                upper-=.233f*ss(.24f,.387f,jaw)*(1-.44f*grin);
                lower+=grin*(.63f*bell((jaw-.415f)/.162f)+1.219f*ss(.718f,.927f,jaw));
                lower-=grin*(.768f+1.074f*ss(.498f,.838f,jaw));
            }else{
                float open=ss(.251f,.52f,jaw);
                upper+=.42f*open*(1-grin)+.237f*ss(.417f,.718f,e.lift);
                upper-=.176f*ss(.56f,.93f,round)*ss(.39f,.183f,jaw);
                upper-=1.624f*oo*ss(.259f,.121f,jaw);
                upper+=.38f*contact*ss(.321f,.182f,jaw);
                lower+=.327f*stretch-.914f*contact-.566f*open;
                lower+=ss(.38f,.569f,jaw)*(1.416f-.739f*ss(.123f,.503f,e.lift));
                lower-=.378f*ss(.222f,.341f,jaw)*ss(.431f,.33f,jaw);
            }
            float gap=man?1.056f:.441f+.461f*ss(.102f,.182f,jaw)+1.094f*contact;
            lower=std::min(upper-gap,lower);
        }
        // An actor can open the jaw behind a seal, but the maxilla
        // is part of the skull. In a spoken line use each actor's
        // resting dental arch. The lips reveal the teeth, never the
        // other way around. Keep the calibrated portrait poses at rest.
        float speak=e.speech,still=1.f-speak;
        const Articulation* arch=detail&&speak>0?identity::principal(man):detail;
        upper=mix(upper,mouthY-(man?.928f:1.683f),speak);
        lower=mix(lower,mouthY-(man?2.25f:2.44f)-
                  (man?12.26f:12.04f)*jaw-1.29f*e.th,speak)-roundingSpace();
        lower=mix(lower,upper-(man?.438f:.638f),.974f*e.sibilant);
        for(bool top:{true,false})for(float s:{-1.f,1.f}){
            const float incisor[]={8.74f,7.43f,6.47f,5.15f,4.27f};
            const float small[]={5.87f,6.24f,6.52f,5.73f,4.87f};
            float edgeShift[]={.0f,top?.361f:.324f,.17f,.836f,1.14f};
            float start=0;
            for(int k=0;k<5;k++){
                float width=top?incisor[k]:small[k];
                width*=top?(man?1.103f:.987f):.996f;
                float dir=top?1:-1;
                float base=(top?upper:lower)+dir*(edgeShift[k]+.241f*s*sinf(k*5.4f+.58f));
                // Contacts stay tight above a small rounded embrasure. The
                // distal edge curves away first on the lateral incisors.
                float individuality=sinf(1.67f*int(who)+2.99f*k+s*1.823f+.582f*dir);
                float wear=elder?.53f:man?1.f:kid?1.1f:1;
                float slender=(k==1?.14f:k==2?.06f:0)+(top?.045f:0);
                // Turn the enamel around the biting edge and over both
                // contacts. At a three-quarter angle the camera sees the
                // side of a canine before it sees the next premolar.
                int across=highDetail?26:15,along=highDetail?24:12;
                int fold=highDetail?5:3;
                g.patch(across+2*fold,along+fold,[&](float u,float v){
                    float lateral=0,bevel=0;
                    if(fold){
                        float p=u*(across+2*fold)-fold;
                        float q=v*(along+fold)-fold;
                        lateral=(p-std::clamp(p,0.f,float(across)))/fold;
                        bevel=sat(-q/fold);
                        u=sat(p/across);
                        v=sat(q/along);
                    }
                    float t=highDetail?.26f*v+.74f*v*v:v;
                    float angle=u*2-1;
                    float corner=powf(fabsf(angle),5.2f);
                    float roundoff=(top?.067f:.015f)*sq(1-t)+.014f*t;
                    float edgeRoll=1-ss(0,.109f,t);
                    if constexpr(highDetail)roundoff+=corner*(.074f+.117f*u+slender)*edgeRoll*wear*(top?.534f:.21f);
                    if(fold&&top)roundoff+=corner*edgeRoll*(k==0?.012f:.053f);
                    float x=s*(start+width*u-angle*roundoff);
                    float edge=.061f+.43f*corner+.094f*angle+(k==2?.64f*sq(angle):.109f*sq(angle));
                    if constexpr(highDetail)edge+=wear*((top?.168f:.09f)+slender+.084f*angle)*corner;
                    if constexpr(highDetail)edge+=.083f*individuality*angle+.031f*sinf(6.38f*angle+2.4f*individuality);
                    float y=base+dir*(edge*(top?.801f:.78f)+(top?9.1f:7.51f)*t+.35f*sq(x/21));
                    // Each pair of central incisors has a shallow convex
                    // cutting edge. The outer incisors show less of
                    // the crown on a smile and roll into the canine.
                    if(fold&&top){
                        float peak=bell((fabsf(x)-3.81f)/5.052f);
                        float arch=ss(7.67f,19.13f,fabsf(x));
                        float tilt=std::clamp(x/14.7f,-1.f,1.f);
                        float lift=ss(.151f,.68f,e.smile)*still;
                        float spread=ss(.387f,.751f,e.jaw)*still;
                        float plane=ss(.678f,.16f,t);
                        float curve=corner*(k==0?.11f:.161f)-.091f*bell(angle/.77f);
                        if(man){
                            y+=plane*(.73f*curve-.109f*peak+.142f*arch
                                +tilt*(.183f+.56f*lift+.21f*spread)+.216f*spread*lift*arch);
                        }else{
                            y+=plane*(.65f*curve-.216f*peak+.431f*arch
                                 -.672f*tilt+.082f*lift);
                        }
                    }
                    // The biting edges describe a shallow arc, climbing
                    // towards the canines and the premolars even at rest.
                    {
                        if(!top)y+=.36f*edge;
                        float lateral=ss(5.f,27.f,fabsf(x));
                        if(top){
                            y+=(man?1.418f:1.717f*(1-.55f*beam(smile(s))))*sq(x/21)+(man?.184f:.387f)*lateral;
                            if(man){
                                float smile=ss(.32f,.731f,e.smile)*still;
                                y-=.433f*smile*bell((fabsf(x)-16.4f)/7.9f);
                                y-=.618f*smile*ss(15.f,24.f,fabsf(x));
                            }
                        }
                        else {
                            float atRest=y;
                            float lift=bell((fabsf(x)-9.4f)/5.62f)*ss(.128f,.219f,jaw)*ss(.66f,.36f,jaw);
                            y+=(man?.273f:.463f)*lift;
                            if(!man)y+=.302f*bell((fabsf(x)-14.f)/5.29f)*ss(.091f,.202f,jaw);
                            else y+=ss(.23f,.757f,e.smile)*(.872f*lateral-.313f-.371f*s)*ss(.23f,.47f,jaw);
                            y+=(man?.29f:.652f)*ss(5.72f,15.88f,fabsf(x))*ss(.05f,.22f,jaw);
                            y=mix(y,atRest,speak);
                            y+=(man?1.061f:.312f)*sq(x/21)+(man?.437f:.591f)*lateral;
                        }
                    }
                    if(top)y+=climb(x);
                    if(detail){
                        float raise=mix(detail->incisor(x),arch->incisor(x),speak);
                        if(top)y+=raise;
                        else y+=std::min(mix(detail->mandible(x),arch->mandible(x),speak),upper-lower+raise-.36f);
                    }
                    float z=(top?78.56f:75.4f-2.43f*jaw-.171f*roundingSpace())-.022f*x*x;
                    if(!top)z+=.767f-.677f*sq(x/26);
                    // The front teeth stand close behind the lip. Further back, a mouth seen from the side is an empty hole with
                    // two or three teeth hanging in the corner of it.
                    z+=FRONT*bell(x/15.f);
                    if(top){
                        float side=ss(7.f,22.f,fabsf(x));
                        z+=.031f+(man?1.019f:.784f)*ss(6,26,fabsf(x));
                        z+=(man?.45f:.573f)*(1-side)*ss(.59f,.03f,t);
                    }
                    if(kid)z+=ADA_ROW*sq(x);
                    z-=.241f*corner+.446f*sq(angle)+.536f*sq((t-.36f)*2);
                    if(fold&&top)z-=.12f*sq(angle)+.117f*corner-.137f*ss(.162f,.023f,t);
                    z+=.127f*angle*s*sinf(2.31f*k+.75f)-.073f*sq(sinf(4*angle+1.66f*t));
                    if constexpr(highDetail)z-=.137f*sq(edgeRoll)+.11f*powf(fabsf(angle),10.f);
                    if constexpr(highDetail)z+=.029f*sinf(8.41f*u+individuality)*ss(.5f,0,t);
                    z-=top?1.53f*t*t:(3.01f+1.67f*jaw)*t;
                    if(!top){
                        // Tuck the roots behind the curve of the lower
                        // cheek, keeping the incisal edge close to the lip.
                        float root=ss(13.5f,27.7f,fabsf(x));
                        z+=.433f*sq(1-t)-root*(.737f+2.738f*ss(.28f,1,t));
                    }
                    float wall=fabsf(lateral);
                    if(fold){
                        float apex=ss(.0f,.52f,bevel);
                        float returnEdge=sq(bevel);
                        float crown=1-.44f*wall;
                        y+=dir*(1.68f*returnEdge-(top?.184f:.227f)*apex)*crown;
                        z-=bevel*(1.649f+1.371f*bevel)+(1.81f+.849f*wall)*wall;
                        x+=s*lateral*(.428f-.94f*wall)*(.627f+.373f*t);
                    }
                    auto gap=lips(x);
                    float lip=top?gap.top-y:y-gap.low;
                    float light=(.967f+.194f*ss(-1,3.68f,lip))*(1-(.546f-.394f*e.smile)*round);
                    const float glad=top?beam(smile(x<0?-1.f:1.f)):0;        // a smile lets light in to the side teeth
                    light*=(1-.032f*corner-.056f*sq(angle))*(1-.813f*(1-.62f*glad)*sq(x/32));
                    {
                        // Darker buccal corridor beyond the canines.
                        if(man&&top)light*=.817f+.116f*ss(.103f,.248f,jaw)+.312f*ss(.391f,.808f,e.smile)*ss(8.4f,18.3f,fabsf(x));
                        light*=top?(man?.922f:1.021f)-(man?.236f:.468f*(1-.80f*glad))*ss(11.f,21.f,fabsf(x)):
                                   (man?1.028f:1.754f)+.193f*ss(.064f,.65f,e.lift)-.266f*ss(6.f,18.7f,fabsf(x));
                    }
                    if(who==FELIX&&top){
                        float grin=ss(.19f,.791f,e.smile);
                        float side=ss(8.4f,23.f,fabsf(x));
                        float high=ss(.08f,.293f,jaw);
                        light*=.853f+.131f*high+grin*(.059f+.33f*side);
                    }
                    if(who==JUNE){
                        float smile=ss(.07f,.359f,e.smile);
                        float side=ss(7.5f,18.7f,fabsf(x));
                        light*=top?(.897f+.066f*ss(.348f,.604f,jaw)-.076f*smile)*(.981f+.241f*side):
                                  (.947f-.124f*smile+.184f*side);
                    }
                    V enamel=rgb(top?0xfff5ef:0xefe0d6);
                    if(fold){
                        enamel*=V{1,.974f,.941f};
                        light*=1-.347f*wall-.529f*bevel+.031f*edgeRoll;
                        // Softer enamel in the recess between neighbouring
                        // crowns. The canines receive less of the key.
                        float seam=ss(.611f,.992f,fabsf(angle));
                        float upperRim=ss(2.937f,.11f,lip);
                        float smile=sat(e.smile);
                        float side=ss(12.39f,23.447f,fabsf(x));
                        float wide=ss(.36f,.725f,jaw);
                        light*=1-(top?.094f:.052f)*seam*(.728f+.272f*edgeRoll);
                        light*=1+.031f*(1-seam)-.057f*upperRim;
                        if(top&&man){
                            light*=1-.173f*smile*wide-.154f*side*smile;
                            light*=1-.068f*ss(.34f,.18f,jaw)*ss(.12f,.24f,jaw);
                        }
                        if(!man){
                            float lift=ss(.034f,.273f,round);
                            float arc=ss(0,1,e.frown);
                            light*=top?1-.117f*side-.131f*lift-.079f*arc
                                      :.938f+.081f*upperRim-.205f*lift;
                        }
                        if(!man){
                            light*=1-(top?.18f*(1-glad):.392f)*ss(9.6f,17.5f,fabsf(x));
                            if(!top)light*=1-.19f*ss(.231f,.381f,jaw);
                        }
                        if(top){
                            light*=1-.159f*ss(1.22f,.08f,lip);
                            if(man)light*=1+.416f*smile*wide+.156f*smile*side-.263f*ss(.157f,.077f,jaw);
                        }
                        else{
                            light*=1-.126f*ss(1.69f,.23f,lip);
                            light*=man?1.168f+.287f*smile:1.132f+.108f*side;
                        }
                    }
                    if constexpr(highDetail){
                        enamel*=1-.018f*k+.016f*individuality;
                        enamel*=V{1,.992f,.98f}*(1-.047f*edgeRoll);
                        enamel=mix(enamel,enamel*V{.94f,1.f,1.096f},edgeRoll);
                    }else enamel*=1-.018f*k;
                    enamel=mix(enamel,rgb(0xa1685d),ss(.66f,.91f,t));
                    V point{x,y,z};
                    if(detail&&detail->surfaces){
                        auto row=top?Articulation::Bite::UpperTeeth:Articulation::Bite::LowerTeeth;
                        point=mix(detail->bite.move(row,point),arch->bite.move(row,point),speak);
                    }
                    return Vertex(point,Paint(enamel*light,ENAMEL,.38f),Q{u,t,top?1.f:-1.f,sat(fabsf(x)/(29+9*glad))});
                },false,dir*s);
                start+=width;
            }
        }
        float th=sat(e.th)*(1-sat(e.close))*(1-sat(e.tuck));
        float tongue=sat(e.tongue);
        float tip=mix(mouthY-6.08f-10.52f*jaw+3.96f*tongue-1.93f*round,upper-1.65f,th);
        // The tongue rises behind the teeth for L, N, D and T.
        // Ease it forward on TH without pushing through the lower lip.
        tip+=speak*(1-th)*(.79f+1.38f*tongue+.68f*jaw-.55f*round);
        tip=mix(tip,upper-1.579f,speak*ss(.09f,.764f,tongue)*(1-th)*.868f);
        tip=mix(tip,std::min(tip,upper-.938f),speak);
        // A flattened tip brushes the upper incisors on TH. An alveolar
        // lifts the dorsum behind them. Keep the centre furrow in the mesh.
        g.patch(44,20,[&](float u,float t){
            float az=u*tau,phi=(t-.5f)*pi;
            float dorsum=ss(.241f,.562f,jaw)*(1-th);
            float x=(15.37f-2.62f*th+3.687f*dorsum)*sinf(az)*cosf(phi);
            float front=cosf(az)*cosf(phi);
            float z=64.26f+front*(9.74f+2.43f*tongue+6.87f*th-2.52f*round);
            z-=(1.12f+3.17f*jaw)*(1-th)*(1-.72f*tongue);
            float voiced=man&&!elder?ss(.33f,.83f,e.smile)*ss(.37f,.819f,jaw)*(1-th)*(1-tongue):0;
            z+=.917f*voiced+1.393f*dorsum;
            float y=mix(mouthY-7.33f-9.21f*jaw,tip,ss(-.81f,.97f,front));
            y+=(2.19f*ss(.43f,.96f,jaw)-.09f)*(1-th)*(1-.71f*tongue);
            float flatten=ss(.26f,1,front)*th;
            y+=sinf(phi)*(4.92f-2.92f*flatten)-.54f*bell(x/1.42f)*ss(-.2f,.55f,t);
            float tint=(.28f+.72f*ss(.24f,1,front))*(1-.296f*round);
            {
                tint*=(1-(man?.372f:-.122f)*ss(.213f,.873f,jaw)*(1-th))*(1+.329f*voiced);
                y+=.601f*voiced;
                y+=ss(.372f,.671f,jaw)*(.9f-.61f*e.smile)*(1-th);
                y+=2.4f*beam(e.smile)*ss(.18f,.50f,jaw)*(1-th)*(1-tongue);      // in a laugh the tongue fills the floor of the mouth
                // A wide, cupped tongue lies beneath the lower teeth
                // on a spread vowel. Its tip still rises on consonants.
                y+=dorsum*(1.706f*sq(x/19.f)-.416f)*(1-tongue);
                tint+=dorsum*(.119f+.159f*(1-front))*(1-.15f*round);
            }
            // Curl the tip up behind the teeth as the blade rises.
            // TH is flatter and advances between the incisors.
            z-=speak*(.379f*th+1.76f*tongue*(1-th));
            tint*=1+speak*(.299f+.167f*tongue);
            V point{x,y,z};
            if(detail&&detail->surfaces)point=detail->bite.move(Articulation::Bite::Tongue,point);
            return Vertex(point,Paint(rgb(0xb36361)*tint,LIP,.49f),Q{u*63,t*41,-6,tint});
        },true);
    }
    void ears(Mesh& g)const{
        for(float s:{-1.f,1.f}){
            V center=elder?V{83.5f,-11.3f,-3.4f}:kid?V{77.4f,-11.3f,-3.4f}:
                man?V{79.79f,-22.26f,-15.77f}:V{74.39f,-14.33f,-13.42f};
            center.x*=s;
            Frame base=Frame{center}.turn(Y,s*(elder||kid?.719f:man?.948f:1.114f))
                                    .turn(Z,-s*(elder||kid?.184f:man?.414f:.361f));
            base.x*=elder?1.172f:kid?1.086f:man?1.454f:1.226f;
            base.y*=elder?1.248f:kid?1.135f:man?1.256f:1.271f;
            // Angle the long axis of the pinna separately from the
            // pitch of the concha. The lobes return under the sideburn.
            if(who==FELIX){
                base.x+=V{-.208f,-.011f*s,.019f*s};
                base.y+=V{.151f*s,.061f,.131f};
            }
            if(who==JUNE){
                base.x+=V{.088f,-.148f*s,-.117f*s};
                base.y+=V{.053f*s,.054f,.043f};
            }
            // The ear axes contain the distinct pitch and scale of each
            // attachment. Convert head-space corrections to these axes
            // once so the surface normals follow the sculpted helix.
            float det=dot(base.x,cross(base.y,base.z));
            V ex=cross(base.y,base.z)/det;
            V ey=cross(base.z,base.x)/det;
            V ez=cross(base.x,base.y)/det;
            Scope ear(g,base);
            // One continuous pinna. The helix folds back over a recessed
            // channel. A Y-shaped ridge divides the concha from the outer
            // rim and dissolves into the soft tissue below the tragus.
            g.patch(88,86,[&](float u,float v){
                float angle=u*tau,latitude=v*pi;
                float radius=sinf(latitude),side=cosf(latitude);
                float x=radius*sinf(angle),y=radius*cosf(angle);
                float warp=1+.198f*y-.081f*bell((y+.525f)/.355f);
                float lobe=bell((x+.044f)/.548f,(y+.73f)/.368f);
                float px=(man?13.94f:12.61f)*(x*warp+.063f*y-.086f*sq(y)-.079f);
                float py=(man?22.72f:20.61f)*y+.87f*x;
                float rim=bell((radius-.819f)/.143f)*ss(-.87f,-.45f,y)*ss(-.91f,-.57f,x);
                float bowl=bell((x+.061f)/.421f,(y+.056f)/.431f);
                float meatus=bell((x+.247f)/.169f,(y+.165f)/.179f);
                float line=x-.335f+.313f*sq(y*1.89f+.65f);
                float ridge=bell(line/.168f,(y+.175f)/.441f);
                float limb=bell((x-.26f-.106f*y)/.147f,(y-.32f)/.267f);
                float fork=bell((y-.314f+.413f*x)/.079f,(x-.029f)/.237f);
                float tragus=bell((x+.459f)/.231f,(y+.193f)/.165f);
                float root=bell((y-.071f+.36f*x)/.091f,(x+.316f)/.347f);
                float lip=bell((x-.012f)/.193f,(y+.422f)/.111f);
                float skin=ss(-.012f,.374f,side);
                float form=5.53f*side+skin*(3.15f*rim-3.14f*bowl-2.176f*meatus+
                     2.32f*ridge+1.73f*limb+1.03f*fork+1.73f*root+2.61f*tragus+1.54f*lip+1.53f*lobe);
                {
                    float groove=bell((radius-.648f)/.081f)*ss(-.662f,-.24f,y);
                    form+=skin*(-.158f*ridge-.115f*limb+.347f*fork+.94f*rim
                                +.34f*tragus+.253f*bowl-.347f*groove);
                }
                {
                    // Give the helix a different pitch to the attached
                    // lobe, so the top curls in towards the temporal bone.
                    form+=(man?-1.64f:1.83f)*y;
                    px-=1.31f*sq(y)*ss(-.33f,-.87f,y);
                }
                V pos={s*px,py,form-1.84f*x-.87f*y};
                if(who==JUNE){
                    // Turn the upper rim back slightly. The small lobe
                    // curls out in front of the hair below the ear.
                    float lift=ss(.423f,1.f,fabsf(y));
                    float arc=ss(.151f,-.771f,x);
                    pos.x+=s*lift*(3.683f-1.879f*arc);
                    pos.y-=y*lift*.229f;
                    pos.z+=lift*(1.371f-.083f*arc);
                    float a=px/13,b=py/21,rim=ss(5,17,px);
                    V adjust={s*(.402f-1.691f*a+.648f*b+.354f*b*b+.606f*rim),
                              -.788f+.352f*a-1.699f*b+2.904f*b*b,
                              .275f-2.036f*a+.194f*b+1.06f*b*b-.503f*rim};
                    pos+=V{dot(ex,adjust),dot(ey,adjust),dot(ez,adjust)};
                }
                {
                    // In the raised outer rim the folded cartilage turns
                    // in on itself. Break its lower edge at the notch
                    // between the tragus and the attached lobe.
                    float tuck=bell((radius-.661f)/.103f)*ss(-.63f,-.22f,y);
                    float crest=bell((radius-.821f)/.172f)*ss(-.89f,-.59f,y);
                    float wall=bell((x+.518f-.31f*y)/.221f,(y+.192f)/.298f);
                    float basin=bell((x+.237f)/.339f,(y+.119f)/.454f);
                    float pad=bell((x-.17f)/.18f,(y-.125f)/.297f);
                    // The tragus leans across the opening. At grazing
                    // angles it hides part of the darker ear canal.
                    float tab=bell((x+.411f+.28f*y-.122f*bell((y+.17f)/.151f))/.155f,
                                   (y+.189f)/.184f);
                    float crease=bell((x+.249f+.237f*y-.118f*bell((y+.17f)/.139f))/.075f,
                                      (y+.195f)/.222f);
                    pos.z+=skin*(1.63f*wall+.51f*crest-.617f*tuck-.792f*basin
                                +.497f*pad+.21f*root+.61f*lobe+1.97f*tab-.814f*crease);
                    // Ease the high rim into a rounded, shallow cup. A
                    // little of the folded lip disappears into the skin.
                    pos.z-=skin*(.434f*ridge+.566f*limb+.72f*fork+.61f*root+.55f*tragus+.26f*lip
                               +ss(.12f,-.733f,y)*(1.71f*rim+.49f*lip));
                    if(man){
                        pos.x+=s*skin*(1.53f*wall+1.97f*tab);
                        pos.z+=skin*(1.74f*tab+.649f*wall);
                    }
                    pos.x+=s*skin*(1.021f*tab+.241f*ridge);
                    // Fit the attachment and helix together. Both ears
                    // use the same section with a subtle difference in tilt.
                    V bend;
                    if(man){
                        bend=V{.069f+.421f*s,-.89f+.171f*s,1.279f}
                            +V{.391f+.413f*s,.033f,.041f}*x
                            +V{-.503f+.61f*s,-.123f-.311f*s,-.517f}*y
                            +V{-.338f,.43f,.332f}*(x*y)
                            +V{-.227f,.086f,.781f}*sq(x)
                            +V{.536f,-.096f,-.117f}*sq(y)
                            +V{-.19f,.079f,.2f}*(sq(x)*y)
                            +V{.056f,.272f,.054f}*(sq(y)*x);
                    }else{
                        bend=V{-.021f,-.41f,-.523f}+V{-.393f,1.24f,-1.83f}*x
                            +V{-.76f,-.689f,-1.314f}*y
                            +V{-.914f,.774f,.203f}*(x*y)
                            +V{.023f,-.681f,-.211f}*sq(x)
                            +V{.557f,.448f,.162f}*sq(y)
                            +V{-.354f,.074f,.277f}*(sq(x)*y)
                            +V{-.347f,1.069f,.042f}*(sq(y)*x);
                    }
                    // Round out the lower third into the jaw.
                    float turn=bell((y+.633f)/.298f);
                    bend.x+=1.223f*x*turn+(man?.439f:1.134f)*lobe;
                    bend.z+=1.317f*turn*ss(.29f,.92f,x)+1.08f*lobe;
                    float tip=ss(.21f,.97f,y);
                    if(!man){
                        bend.x-=tip*(1.31f+1.641f*ss(-.24f,.82f,x));
                        bend.z+=tip*(.933f-2.09f*ss(-.16f,.776f,x));
                        bend.y+=tip*(.41f-1.73f*x);
                    }
                    bend.x*=s;
                    pos+=V{dot(ex,bend),dot(ey,bend),dot(ez,bend)};
                }
                V tint=complexion*V{1.01f,.952f,.925f};
                if(kid)tint*=V{.96f,.92f,.86f};
                tint*=1-skin*(V{.234f,.373f,.339f}*bowl+V{.321f,.421f,.411f}*meatus);
                tint*=1+.081f*rim+.045f*(ridge+tragus)+.024f*lip;
                {
                    float fold=bell((radius-.642f)/.104f)*ss(-.713f,-.36f,y);
                    tint*=1-.076f*bowl-.017f*skin+.164f*rim;
                    tint*=1+skin*(.195f*(ridge+tragus+limb)+.121f*fork-.171f*fold);
                }
                float thin=ss(.31f,.781f,radius)*(.79f-.51f*lobe);
                {
                    float red=ss(.62f,.17f,side)*ss(.3f,.98f,radius);
                    tint*=man?V{1.016f,1.068f,1.072f}:V{1.016f,1.019f,1.062f};
                    tint*=1+red*V{.182f,.091f,.064f}-.043f*skin*bowl;
                    thin*=(man?.974f:.936f)+.33f*ss(.79f,.979f,radius);
                    // Warmth in the scapha and a pale translucent lip
                    // of skin over the outermost cartilage.
                    float ridge=bell((radius-.867f)/.094f);
                    float hollow=bell((radius-.652f)/.126f)*ss(-.713f,-.35f,y);
                    float bowlTint=bell((x+.06f)/.51f,(y+.114f)/.427f);
                    float wall=bell((x+.51f)/.239f,(y+.131f)/.32f);
                    tint*=man?V{.937f,.979f,.945f}:V{.872f,.881f,.874f};
                    tint*=1-V{.113f,.284f,.289f}*hollow*skin;
                    tint*=1-V{.114f,.084f,.043f}*skin*bowlTint;
                    tint*=1-V{.054f,.035f,.041f}*skin+.136f*ridge;
                    tint*=1+skin*(.164f*wall+.132f*lip);
                    tint*=1+V{.371f,.541f,.426f}*meatus*skin;
                    tint*=1+V{.116f,.139f,.177f}*skin*bowl;
                    thin*=.513f+.691f*ss(.68f,.934f,radius);
                }
                V normal=v==0?unit(V{.15f*s,.044f,1}):v==1?-Z:V{};
                Vertex ear(pos,Paint(tint,SKIN,.585f),Q{px,py,-.81f,thin},normal);
                if(!elder){     // the renderer's light on this chart is made for paler skin than his
                    ear.c.w=.731f;
                    ear.uv=Q{14*x,22*y,man?-.914f:-.713f,thin};
                }
                return ear;
            },true,s);
        }
    }
    // ---- Mr Okafor's hair and beard: short dense curls ----
    // Coils narrower than a pixel sparkle when each one catches the light by itself. His spring up together in small tufts:
    // the tips lean in to the middle of their tuft, the light rolls over it as over a small dome, and it is darker between
    // two of them. The scattered middles are fixed to the skull and to the resting face, so nothing swims when he talks.
    static constexpr float TUFT=5.2f;           // from one tuft to the next, mm
    static constexpr float TUFT_LEAN=.36f;      // how far the tips lean in, 0..1
    static constexpr float TUFT_ROUND=.60f;     // how round the light makes a tuft
    static constexpr float MOUSTACHE=56.2f;     // the middle of the moustache lies this far below the eyes
    static constexpr float LIP_FREE=6.6f;       // no moustache hair grows closer than this over the line of the mouth
    static constexpr float SILVER_EVEN=.78f;    // how much alike neighbouring hairs are in colour, 0..1
    struct Tuft {
        V middle;       // from the root to the middle of its tuft, mm
        float open;     // 0 in the parting between two tufts, 1 inside one
        float tone;     // -1..1, one per tuft
    };
    static Tuft tuft(V p){
        int c[3]={int(floorf(p.x/TUFT)),int(floorf(p.y/TUFT)),int(floorf(p.z/TUFT))};
        Tuft best{};float near=1e9f,next=1e9f;
        for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)for(int k=-1;k<2;k++){
            int x=c[0]+i,y=c[1]+j,z=c[2]+k;
            Dice dice{uint32_t(x*73856093)^uint32_t(y*19349663)^uint32_t(z*83492791)};
            float a=dice(),b=dice(),d=dice(),tone=dice.sym();
            V to=V{x+.14f+.72f*a,y+.14f+.72f*b,z+.14f+.72f*d}*TUFT-p;
            float away=len(to);
            if(away<near){next=near;near=away;best.middle=to;best.tone=tone;}
            else next=std::min(next,away);
        }
        best.open=ss(0,.42f,(next-near)/TUFT);
        return best;
    }
    // Works one coil, everything in the mesh from `begin` on, into its tuft. `surface`: which way the skin faces there.
    // Groom::crop() sets the coils on the head too far apart to hide the cap below them, so each one gets a few finer
    // neighbours here, turned another way.
    static constexpr int NEIGHBOURS=3;
    static void nap(Mesh& g,size_t begin,V surface,float together){
        const float inv=1.f/dot(g.f.x,g.f.x);
        const size_t end=g.v.size(),last=g.tri.size();
        size_t first=last;
        while(first&&g.tri[first-1]>=begin)first--;
        const V root=g.f.local(g.v[begin].p.xyz)*inv,x=unit(cross(surface,fabsf(surface.y)<.9f?Y:X)),z=cross(surface,x);
        // The radius of a coil comes straight from the dice and never moves, so its neighbours keep their places.
        Dice dice{std::bit_cast<uint32_t>(g.v[begin].uv.w)};
        for(int k=0;k<(highDetail?NEIGHBOURS:NEIGHBOURS-1);k++){
            const float around=dice()*tau,away=dice.range(.7f,2.2f),turn=dice.range(1.f,5.f),fine=dice.range(.60f,.85f),tone=dice.range(.94f,1.06f);
            const V to=x*(.45f*away*cosf(around))-z*(away*fabsf(sinf(around)));     // up the head: never out over the hairline
            const float c=cosf(turn),sn=sinf(turn);
            const size_t base=g.v.size();
            for(size_t i=begin;i<end;i++){
                const size_t ring=begin+(i-begin)/4*4;       // three sides and the seam
                const V middle=(g.v[ring].p.xyz+g.v[ring+1].p.xyz+g.v[ring+2].p.xyz)/3.f;
                Vertex a=g.v[i];
                V p=g.f.local(mix(middle,a.p.xyz,fine))*inv-root,n=g.f.local(a.n.xyz+g.f.o)*inv;
                auto spin=[&](V v){float u=dot(v,x),w=dot(v,z);return surface*dot(v,surface)+x*(c*u-sn*w)+z*(sn*u+c*w);};
                a.p.xyz=g.f.at(root+to+spin(p));a.n.xyz=g.f.normal(unit(spin(n)));a.c.xyz*=tone;
                g.v.push_back(a);
            }
            for(size_t i=first;i<last;i++)g.tri.push_back(uint32_t(g.tri[i]-begin+base));
            if(g.charted){auto chart=g.charts.back();chart.base=uint32_t(base);g.charts.push_back(chart);}
            nap(g,base,surface,together,tuft(root+to));
        }
        nap(g,begin,end,surface,together,tuft(root));
    }
    static void nap(Mesh& g,size_t begin,V surface,float together,const Tuft& part){nap(g,begin,g.v.size(),surface,together,part);}
    static void nap(Mesh& g,size_t begin,size_t end,V surface,float together,const Tuft& part){
        // Nothing leans on the line between two tufts, where a hair could change sides from one frame to the next.
        V in=(part.middle-surface*dot(part.middle,surface))*part.open;
        V n=g.f.normal(unit(surface-in*(TUFT_ROUND/TUFT))),lean=g.f.dir(in);
        const V dark=rgb(0x4f4945),light=rgb(0xb8b4ad);
        for(size_t i=begin;i<end;i++){
            auto& q=g.v[i];float rough=q.n.w,t=q.uv.y;
            q.p.xyz+=lean*(TUFT_LEAN*t);
            q.n=four(unit(mix(q.n.xyz,n,together),n),rough);
            float white=dot(q.c.xyz-dark,light-dark)/dot(light-dark,light-dark);
            white=mix(white,.50f,SILVER_EVEN)+.09f*part.tone*part.open;
            q.c.xyz=mix(dark,light,white)*((.80f+.20f*part.open)*(.76f+.27f*t));
        }
    }
    // The short hair round the back of the ear and down the nape, where Groom::crop() ends in a clean edge: how thickly it
    // grows at an angle round the skull, 0..1. It thins out into the skin of the neck.
    static float nape(float angle,float y){
        static constexpr P low[]={{1.40f,-14},{1.52f,-4},{1.64f,-16},{1.78f,-42},{1.95f,-62},{2.3f,-73},{pi,-75}};
        float q=fabsf(angle);
        return ss(1.40f,1.52f,q)*ss(-3.f,17.f,y-profile(low,q))*ss(34,20,y);
    }
    void scruff(Mesh& g)const{
        Dice rng{0x5c4aff};
        for(int j=0;j<(highDetail?30000:21000);j++){
            float angle=rng.range(1.40f,pi)*(rng()<.5f?-1.f:1.f),y=rng.range(-80,26);
            float cover=nape(angle,y);
            if(rng()>cover)continue;
            V root=skin(angle,y,false,false).p.xyz,n=unit(V{sinf(angle),-.5f*ss(-45,-78,y),cosf(angle)});
            V T=unit(cross(Y,n)),up=cross(n,T);
            V dir=unit(n*.62f-up*.80f+T*rng.range(-.36f,.36f));
            float length=rng.range(2.1f,3.9f)*(.35f+.65f*cover),r=rng.range(.20f,.36f)*(.45f+.55f*cover),offset=rng()*tau;
            V dye=mix(complexion*.66f,mix(rgb(0x4f4945),rgb(0xb8b4ad),sat(.44f+rng.range(-.22f,.22f))),.45f+.55f*cover);
            size_t begin=g.v.size();
            g.tube(5,3,[&](float t){
                float a=offset+5.6f*t;
                return four(root+dir*(length*t-.6f)+(T*.70f*sinf(a)+n*.50f*cosf(a))*(.3f+.7f*t)*cover,r*(1-.72f*t*t));
            },Paint(dye,BEARD,.92f),T);
            Tuft part=tuft({78*angle,y,900});part.middle=T*part.middle.x+up*part.middle.y;
            nap(g,begin,n,.80f,part);
        }
    }
    void whiskers(Mesh& g)const{
        Dice rng{0xb640a};
        const int count=highDetail?45000:30000;
        for(int j=0;j<count;j++){
            float angle=rng.range(-1.61f,1.61f),y=rng.range(-112,18);
            float x=width(y)*sinf(angle);
            float coverage=grey(fabsf(x),y);
            bool moustache=y>-67&&fabsf(x)<35;
            if(rng()>coverage*(moustache?1.6f:1.f))continue;
            if(moustache&&y<mouthY+LIP_FREE-.004f*x*x)continue;
            if(moustache&&y>-52.6f&&fabsf(x)<17)continue;      // none under the nostrils
            V surface=skin(angle,y,false,y>mouthY).p.xyz;
            V n=unit(V{sinf(angle),-.83f*ss(-77,-108,y),cosf(angle)});
            V T=unit(cross(Y,n)),up=cross(n,T);
            float side=x<0?-1.f:1.f,lean=side*(moustache?.76f:-.17f);
            // Clipped close on the cheeks and fuller at the chin, whitest at the chin and salt-and-pepper towards the ears.
            // Where the beard thins out up the cheek the hairs are short and fine: no edge.
            float chin=ss(-70,-96,y)*ss(52,12,fabsf(x)),cheek=ss(-62,-28,y)*!moustache,full=moustache?1.f:ss(.10f,.95f,coverage);
            V dir=unit(n*(.60f-.16f*cheek)-up*(.86f+.2f*cheek)+T*(lean+rng.range(-.34f,.34f)));
            float length=rng.range(3.0f,4.8f)*(moustache?.86f:1+.30f*chin-.30f*cheek)*(.45f+.55f*full);
            float r=rng.range(.17f,.29f)*(.58f+.42f*full);
            float white=.46f+.34f*chin-.18f*cheek+(moustache?.30f:0.f);
            V tint=mix(rgb(0x57504b),rgb(0xbab6af),sat(white+rng.range(-.24f,.24f)));
            // The finest ones take the colour of the skin they lie on.
            tint=mix(complexion*.72f,tint,.62f+.38f*full);
            float offset=rng()*tau;
            size_t begin=g.v.size();
            g.tube(5,3,[&](float t){
                float a=offset+t*5.6f;
                V curl=(T*.74f*sinf(a)+n*.52f*cosf(a))*(.3f+.7f*t)*(.5f+.5f*full);
                return four(surface+dir*(length*t-.63f)+curl,r*(1-.76f*t*t));
            },Paint(tint,BEARD,.92f),T);
            // Tufts on the resting face, unrolled. Moustache hairs are combed, not curled together.
            Tuft part=tuft({78*angle,y,300});
            part.middle=(T*part.middle.x+up*part.middle.y)*(moustache?.3f:1.f);
            nap(g,begin,n,.80f,part);
        }
    }
    void beard(Mesh& g)const{
        if(!man)return;
        if(elder){whiskers(g);scruff(g);return;}
        Dice random{991};
        for(int j=0;j<(highDetail?30000:17000);j++){
            float angle=random.range(-1.69f,1.69f),y=random.range(-112.7f,-13.f);
            float x=width(y)*sinf(angle);
            auto bed=stubble(x,y);
            if(random()>bed.density())continue;
            // Choose roots from the neutral map, never the changing
            // expression. Retire a hair inside the skin as the lip passes.
            auto lipShape=lips(x);
            float philtrum=ss(-53.4f,-56.f,y)*ss(-60.58f,-58.59f,y);
            float clearance=y>-73&&y<-54?std::max(.824f*philtrum,ss(.985f,1.149f,lipShape.q)):1;
            V p=skin(angle,y,false,y>mouthY).p.xyz;
            V n=unit(V{sinf(angle),-.53f*ss(-72,-105,y),cosf(angle)});
            float v=random.range(.359f,1.03f);
            float lean=tanhf(x*.25f)*(1.183f*bed.moustache-.216f);
            float clump=sinf(1.14f*x-.319f*y+1.441f*sinf(.59f*y+.283f*x));
            V d=unit(n*.432f-Y*(.91f+.365f*v)+X*(lean+.21f*random.sym()+.152f*clump));
            V mid=p+(.259f-1.87f*(1-clearance))*n;
            float span=(1.25f+.55f*bed.chin+.25f*bed.moustache)*random.range(.517f,1.37f);
            float strength=.786f+.171f*clump+.116f*ss(-51,-90,y);
            float r=random.range(.053f,.098f)*(1-.447f*bed.moustache)*strength*(.42f+.58f*ss(.05f,.60f,bed.density()));
            g.tube(1,3,[&](float t){return four(mid+d*(span*(t-.427f)),r*(1-.84f*t)*v);},
                Paint(baseBeard()*random.range(.928f,1.419f),BEARD,.746f),Y,1.f,4);
        }
        // A separate sweep down each half of the upper lip. Short hairs
        // at the philtrum turn out and become longer before the corners.
        for(float s:{-1.f,1.f})for(int i=0;i<(highDetail?520:360);i++){
            float u=random.range(.014f,.941f);
            float a=u*29.186f+.692f*ss(.37f,.02f,u);
            // Groups of adjacent roots comb outwards in the same
            // direction, with smaller differences between fibres.
            float cluster=sinf(63.8f*u+1.2f*s+1.41f*sinf(21*u));
            float root=mouthY+11.52f-7.038f*powf(u,2.79f)+random.sym()*3.828f+.343f*s+.642f*cluster;
            float angle=asinf(s*a/width(mouthY));
            float run=random.range(2.1f,3.7f)+.349f*cluster;
            float side=random.range(.53f,.973f)*ss(1.21f,.47f,u)+.116f*cluster;
            float end=std::max(mouthY+.41f,root-run);
            V p=skin(angle,root,false,true).p.xyz;
            V q=skin(asinf(s*(a+run*side)/width(mouthY)),end,false,true).p.xyz;
            float clearance=ss(.846f,1.028f,lips(q.x).q);
            float tuck=ss(9.33f,6.42f,root-mouthY)*(1-clearance);
            float radius=random.range(.041f,.073f)*(.517f+.364f*ss(0,.134f,u))*(.924f+.155f*cluster);
            float roll=random.range(.174f,.719f);
            V n=unit(V{s*.49f*u,-.32f,1});
            g.tube(3,3,[&](float t){
                V center=mix(p,q,t)+n*(t*(1.07f-.703f*t)+roll*sinf(pi*t)-.17f-1.13f*tuck);
                return four(center,radius*(1-.94f*t*t));
            },Paint(baseBeard()*random.range(1.06f,1.724f),BEARD,.814f),n,1.f,8);
        }
    }
    V baseBeard()const{return rgb(who==FELIX?0x3d2c24:0x463028);}
    V fitted(V p,V* n=nullptr)const{
        if(kid)return AdaForm::at(p,n);
        if(elder)return p;
        V q=FacialForm::at(man,p,n);
        if(!detail)return q;
        if(detail->cage.active)q=detail->cage.at(q,n);
        if(detail->orbit.active)q=detail->orbit.ridge(q,n);
        return detail->perimeter.active?detail->perimeter.at(q,n):q;
    }
    void fit(Mesh& g,size_t start=0)const{
        if(kid){AdaForm::apply(g,start);return;}
        if(elder)return;
        FacialForm::apply(g,start,man);
        if(detail&&detail->cage.active)detail->cage.apply(g,start);
        if(detail&&detail->orbit.active)detail->orbit.shape(g,start);
        if(detail&&detail->perimeter.active)detail->perimeter.apply(g,start);
    }
    void build(Mesh& g)const{shell(g);ears(g);eyes(g);oral(g);beard(g);}
};
} // namespace jf
