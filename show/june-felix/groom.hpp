#pragma once
#include "face.hpp"
#include "lip-shutter.hpp"
#include "craft.hpp"
#include "crown.hpp"
#include "lustre.hpp"
#include "undertone.hpp"

namespace jf {
// A groom is a fan of partings, not a stack of shells. Wide section curves
// carry a fine strand shader. Smaller, individually tapered curves break the
// section edges and silhouette. All randomness is stable in follicle space.
struct Groom {
    const Head& h;
    Mesh& g;
    Dice rng{101};
    V base;
    V ends,top;
    float sway,lag;
    // The crown, exposed bends and fine ends have different cuticle
    // wear. Hold the optical type fixed over a complete guide, even
    // where it crosses a second curve or moves through the air.
    enum Comb { PLAIN, LOOP, BANGS, PART, TIP, TUFT, ROLL, FLARE, CREST };
    Comb combType=PLAIN;
    HairField followers;
    vector<HairStation>* record=nullptr;
    size_t looseSince=0;
    size_t station=0;
    int lockIndex=0;
    Groom(const Head& model,Mesh& m,V loose={},V bun={})
        :h(model),g(m),base(rgb(h.elder?0x716961:h.man?0x2f221c:0x271d1b)),
         ends(loose),top(bun),sway(loose.x),lag(loose.y){}
    Paint pigment(float scale){return Paint(base*scale,HAIR,.46f);}
    static V axis(V p){return unit((p-V{0,9,-12})*V{1.2f,.84f,1.f});}
    // Approximate the solid angle of the hair above each point of the
    // forehead, cheek and ear. The same guide sections that are combed
    // into locks populate a low-frequency field in head space. A moving
    // tip contributes in proportion to its width. Leave direct shadowing
    // to the light maps and cast rays in the room as before.
    struct Shade {
        static constexpr int nx=53,ny=49,nz=30;
        static constexpr float cell=4.f;
        vector<float> weight;
        Shade():weight(nx*ny*nz){}
        static int index(int x,int y,int z){return (z*ny+y)*nx+x;}
        static V grid(V p){return (p+V{104,84,16})/cell;}
        void span(V a,V b,float r){
            if(r<.6f)return;
            V p=(a+b)*.5f;
            if(p.z< -25||p.y>113||p.y< -94)return;
            float radius=std::min(15.f,r);
            V q=grid(p-Y*(.28f*radius+2.7f));
            float d=(11.f+1.24f*radius)/cell,inv=1/(d*d);
            float area=std::min(14.f,len(a-b))*radius*inv*.051f;
            for(int k=std::max(0,int(q.z-d));k<=std::min(nz-1,int(q.z+d));k++){
                float dz=(k-q.z)*(k-q.z)*inv;
                for(int j=std::max(0,int(q.y-d));j<=std::min(ny-1,int(q.y+d));j++){
                    float w=1.f-dz-sq(j-q.y)*inv;
                    if(w<=0)continue;
                    int offset=index(0,j,k);
                    for(int i=std::max(0,int(q.x-d));i<=std::min(nx-1,int(q.x+d));i++){
                        float v=std::max(0.f,w-sq(i-q.x)*inv);
                        weight[offset+i]+=area*v*v;
                    }
                }
            }
        }
        float sample(V p)const{
            V q=grid(p);
            if(q.x<0||q.x>=nx-1||q.y<0||q.y>=ny-1||q.z<0||q.z>=nz-1)return 0;
            int i=int(q.x),j=int(q.y),k=int(q.z);
            int a=index(i,j,k);
            auto pair=[&](int s){return mix(weight[s],weight[s+1],q.x-i);};
            auto plane=[&](int s){return mix(pair(s),pair(s+nx),q.y-j);};
            float density=mix(plane(a),plane(a+ny*nx),q.z-k);
            return density/(1.21f+density)*ss(-15.f,1.f,p.z);
        }
    };
    Shade* shade=nullptr;
#ifdef JF_TAKE
    void tendrils(const HairStyle& style){
        // Short flyaways and longer loose locks use the same parallel
        // transport frame. Follow a tapered centre and let a few fibres
        // fan apart and meet again where the lock changes direction.
        int i=0;
        for(const auto& guide:style.wisps){
            Dice random{1721u+uint32_t(i++)*2221u};
            float radius=0;
            for(Q p:guide.path)radius=std::max(radius,p.w);
            int count=radius>1.61f?13:radius>.72f?7:radius>.32f?3:0;
            V tint=guide.tint.xyz;
            auto start=g.v.size();
            if(radius>1.82f){
                // A wider tuft uses the same winding, cuticle variation and
                // raised secondary fibres as the rest of the hairstyle.
                Head plain=h;
                plain.detail=nullptr;
                Groom braid(plain,g);
                braid.rng=random;
                braid.combType=PART;
                braid.base=base*tint;
                vector<Q> shape(guide.path.begin(),guide.path.end());
                braid.lock(shape,guide.tint.w,7,41,axis(shape[5].xyz),1,true,true);
            }else for(int strand=0;strand<=count;strand++){
                float phase=random.range(0.f,tau);
                float spin=random.range(-1.83f,1.83f);
                float bow=random.range(.81f,1.321f);
                float tone=strand?random.range(.753f,1.51f):1;
                auto colour=Paint(base*tint*tone,HAIR,.46f);
                auto point=[&](float t){
                    Q knot=spline(guide.path,t);
                    knot.w=std::max(.004f,knot.w);
                    if(strand){
                        float a=phase+spin*t+.318f*sinf(t*6.f);
                        float amount=(bow+.115f*sinf(5*t+phase))*knot.w;
                        float lift=ss(0,.429f,t)*ss(1,.81f,t)*(.183f+.211f*sinf(t*12.f+phase));
                        V radial={cosf(a),sinf(a),sinf(a*.783f)};
                        knot.xyz+=(amount+lift)*radial;
                        knot.w=std::min(knot.w*.421f,.057f+.032f*bow);
                    }
                    return knot;
                };
                g.tube(strand?38:59,strand?4:9,point,colour,Z,guide.tint.w,phase);
            }
            for(size_t j=start;j<g.v.size();j++)g.v[j].p.w=float(HAIR)+float(300+i)/1024.f;
        }
    }
#endif
    void portrait(LipRows* lips=nullptr){
        size_t start=g.v.size();
        size_t top=h.shell(g);
        h.ears(g);
        size_t end=g.v.size();
        h.eyes(g);
        if(lips)*lips=(h.kid||h.elder)?LipRows{}:LipRows{top,g.v.size()};
        h.oral(g);h.beard(g);
        if(h.kid)h.fit(g,start);
        if(h.kid||h.elder){build();return;}
        h.fit(g,start);
        Shade volume;
#ifdef JF_TAKE
        size_t firstLock=g.v.size();
#endif
        shade=&volume;build();shade=nullptr;
#ifdef JF_TAKE
        // Bend the entire comb in skull coordinates. The scalp and the
        // corneas never receive a lock displacement.
        if(h.detail&&h.detail->style&&h.detail->style->motion){
            HairField movement{h.detail->style->motion};
            movement.gather(g,firstLock);
        }
        // Loose ends have their own time samples in the same frame.
        if(h.detail&&h.detail->style)tendrils(*h.detail->style);
#endif
        float coeff=1/dot(g.f.x,g.f.x);
        for(size_t i=start;i<end;i++){
            auto& vertex=g.v[i];
            V p=g.f.local(vertex.p.xyz)*coeff;
            float cover=volume.sample(p);
            V amount=h.man?V{.191f,.226f,.25f}:V{.126f,.171f,.159f};
            vertex.c.xyz*=1-cover*amount;
            if(h.man&&p.y>14&&p.z>8){
                // Root shadow in the skin, independent of the direction
                // of the part. The longer right lock shields a wider strip.
                float a=asinf(std::clamp(p.x/std::max(1.f,h.width(p.y)),-.98f,.98f));
                float under=line(a)-p.y;
                float length=ss(.09f,.51f,a);
                float edge=ss(10.93f+7.81f*length,.72f,under)*ss(16,27,p.y);
                float fold=bell((p.x-40)/19.7f,(p.y-58)/10.9f);
                float cast=cover*ss(41,57,p.y)*ss(57,19,fabsf(p.x));
                vertex.c.xyz*=1-V{.403f,.46f,.514f}*edge-V{.217f,.273f,.299f}*fold
                               -V{.096f,.148f,.181f}*cast;
            }
        }
    }
    struct StrandSection {V p,d,u,v;float r;};
    // The middle of the bun, the elastic and the free curls undergo
    // the same 3D cut as the guides combed over them.
    void fitSection(StrandSection& section,Q q,bool shaped=false)const{
        if(h.who==FELIX&&!shaped){
            float crown=ss(62,124,q.y);
            float bank=ss(27,75,fabsf(q.x))*ss(59,-5,q.z)*ss(5,43,q.y);
            float eyebrow=ss(46,78,q.z)*ss(105,71,q.y)*ss(63,20,fabsf(q.x));
            float temple=ss(63,85,fabsf(q.x))*ss(44,14,q.y)*ss(-7,23,q.z);
            float front=ss(83,61,q.x)*ss(2,17,q.x)*ss(29,61,q.z)*ss(69,45,q.y);
            float part=ss(-20,-76,q.x)*ss(1,54,q.z)*ss(20,71,q.y);
            float hook=ss(18,41,q.x)*ss(76,58,q.x)*ss(51,74,q.z)*ss(83,57,q.y);
            float back=ss(-18,-91,q.z)*ss(-23,37,q.y);
            q.z+=2.24f*front-7.07f*temple-7.16f*part+1.24f*back;
            q.x+=part*3.13f+hook*3.19f+front*.71f;
            q.y+=front*(3.27f-1.62f*ss(48,54,q.x))+.653f*part;
            q.y+=4.91f*temple*ss(-12,33,q.y)+7.41f*eyebrow-2.19f*temple;
            q.w*=1-.127f*temple-.067f*part-.153f*hook;
            q.x*=1-.053f*bank;
            q.y-=4.76f*crown;
            q.w*=1-.114f*crown-.078f*bank;
            // The curl bends back into the forelock. A broad base
            // near the part and a thinner lip keep the curl readable
            // all the way round to a profile.
            float fringe=ss(45,82,q.y)*ss(86,41,fabsf(q.x));
            float relief=std::max(0.f,q.z-68.4f);
            q.z-=relief*(.24f+.227f*fringe);
            float lift=ss(27,51,q.x)*ss(84,67,q.x)*ss(33,69,q.z)*ss(93,62,q.y);
            q.z-=lift*5.61f;
            q.x+=lift*2.74f;
            q.w*=1-lift*.161f;
            q.x-=ss(48,86,q.z)*ss(39,9,fabsf(q.x))*ss(101,69,q.y)*3.21f;
            float right=ss(66,93,q.x)*ss(65,96,q.y);
            q.z-=right*17.21f;
            q.y+=right*4.16f;
            q.x-=right*6.43f;
            float softness=ss(57,88,fabsf(q.x))*ss(29,-11,q.z)*ss(48,80,q.y);
            q.x*=1-.042f*softness;
            q.y+=softness*1.65f;
            q.w*=1+.081f*softness;
            float peak=ss(106,135,q.y)*ss(31,11,q.z);
            q.y-=peak*6.78f;
            q.x+=peak*1.25f;
            // The shorter bank sweeps up and back to expose the
            // whole temple. Offset the outer tips along the wave.
            float liftOff=ss(55,84,q.x)*ss(84,105,q.y)*ss(84,52,q.z);
            q.z+=liftOff*6.41f;
            q.x+=liftOff*2.33f;
            q.y+=liftOff*1.06f;
            q.y-=ss(-2,-22,q.y)*ss(38,67,fabsf(q.x))*ss(-19,6,q.z)*1.86f;
        }else if(h.who==JUNE){
            // Keep the crown full behind the ear, but leave the
            // temple flat. The anchor of a side curl stays at skin.
            float bun=ss(86,130,q.y)*ss(-27,-65,q.z);
            float rear=ss(-11,-78,q.z)*ss(118,35,q.y)*ss(-83,-31,q.y);
            float fringe=ss(61,82,q.z)*ss(88,39,q.y);
            float parted=ss(-9,17,q.x)*ss(48,24,q.x);
            float temple=ss(30,69,q.x)*ss(-13,34,q.z)*ss(99,66,q.y);
            float bottom=ss(-2,-50,q.y)*rear;
            float high=ss(11,48,q.y)*rear;
            q.z-=8.52f*rear-12.76f*bottom+5.53f*high;
            q.y+=.26f*rear-2.81f*bun;
            q.x+=1.12f*bun;
            q.x*=1-.067f*bottom+.021f*high;
            float lifted=ss(-66,-44,q.x)*ss(15,-18,q.x)*ss(18,38,q.y);
            q.y+=fringe*(7.21f*parted+.37f+3.81f*lifted);
            q.z-=fringe*(1.73f+3.28f*parted);
            q.x-=fringe*(2.64f+3.02f*parted)+temple*4.61f;
            q.w*=1-.151f*fringe-.013f*bun+.027f*rear-.097f*temple;
        }
        if(h.who==FELIX){
            float base=ss(52,66,q.z)*ss(30,1,fabsf(q.x))*ss(82,67,q.y);
            q.z-=base*4.18f;
            q.y+=.98f*base;
            // Smooth the transition to the part on the right temple.
            float turn=ss(21,43,q.x)*ss(67,48,q.x)*ss(52,69,q.z)*ss(96,72,q.y);
            q.y+=turn*2.31f;
            q.z-=turn*1.58f;
            float corner=ss(89,74,q.y)*ss(51,70,q.z)*ss(-41,-26,q.x)*ss(-1,-15,q.x);
            q.y+=corner*1.21f;
            float roll=ss(54,80,q.z)*ss(110,82,q.y)*ss(57,71,q.y)*ss(63,24,fabsf(q.x));
            q.y-=roll*1.337f;
            float tip=ss(36,48,q.x)*ss(71,55,q.x)*ss(88,61,q.y)*ss(45,71,q.z);
            q.x+=tip*1.57f;
            q.y-=tip*2.48f;
            q.z+=tip*1.341f;
            q.w*=1-tip*.118f;
            float back=ss(55,86,q.x)*ss(38,-34,q.z)*ss(44,77,q.y);
            q.y-=back*4.72f;
            q.x-=back*4.47f;
            q.z+=back*4.87f;
            q.w*=1-.096f*back;
            float front=ss(57,78,fabsf(q.x))*ss(29,-5,q.y)*ss(-16,11,q.z);
            q.w*=1-front*.11f;
            q.z-=front*1.173f;
            q.y+=front*1.241f;
        }
        if(h.who==JUNE){
            // Let the two sweeps cross close to the part, then fan
            // out. The longer edge bows down towards the temple.
            float face=ss(42,77,q.z)*ss(111,78,q.y)*ss(-1,23,q.y);
            float bend=bell((q.x+8.8f)/37.8f,(q.y-66)/27.f);
            q.z-=face*(4.23f*bend+1.7f*ss(16,35,q.x));
            q.x+=face*(2.76f*ss(34,18,q.x)*ss(-35,-7,q.x)-.94f*bend);
            float part=bell((q.x-24)/15.83f,(q.y-91)/10.8f)*ss(45,67,q.z);
            q.x-=part*3.08f;
            q.y+=part*2.46f;
            q.y-=face*(2.16f*bell((q.x+49)/24,(q.y-26)/19)+1.91f*bend);
            // In profile the side curl starts behind the temples.
            // Keep the left end narrow and give the right one a
            // turn towards the front as it clears her jaw.
            float side=ss(52,67,fabsf(q.x))*ss(33,3,q.y)*ss(-2,10,q.z);
            float arc=ss(-8,-57,q.y);
            if(q.x<0){
                q.z-=side*(6.07f-3.03f*arc);
                q.x+=side*1.31f;
            }else{
                q.z+=side*(3.84f-2.44f*arc);
                q.x-=side*(3.46f-2.89f*arc);
            }
            q.w*=1-.132f*side*ss(4,-12,q.y);
            // Soften the peak at the part and bow the temple back
            // towards the gathered hair above the ear.
            float tip=bell((q.x-24.5f)/14.6f,(q.y-92.f)/9.87f)*ss(47,63,q.z);
            q.y-=tip*5.213f;
            float front=ss(43,78,q.z)*ss(14,44,q.y)*ss(95,71,q.y);
            q.z-=2.37f*front*ss(28,3,q.x);
            float shortEdge=ss(-2,-18,q.x)*ss(-44,-22,q.x)*ss(21,36,q.y)*ss(66,39,q.y)*ss(57,86,q.z);
            q.y+=shortEdge*1.82f;
            q.w*=1-.18f*shortEdge;
            float split=ss(12,-9,q.x)*ss(-36,-23,q.x)*ss(13,23,q.y)*ss(53,29,q.y)*ss(57,80,q.z);
            q.y+=split*1.546f;
            q.x-=split*.63f;
            q.z-=split*1.38f;
            float lower=ss(-6,-49,q.y)*ss(53,67,fabsf(q.x))*ss(-6,16,q.z);
            q.w*=1-.197f*lower;
            q.z+=lower*(q.x<0?.33f:2.47f);
            q.x+=lower*(q.x<0?-.831f:1.653f);
            float fall=ss(4,-38,q.y)*ss(-30,-65,q.z);
            q.y-=3.28f*fall;
            float hoop=ss(58,86,q.y)*ss(-47,-69,q.z);
            q.x+=hoop*(1.51f-.027f*q.x);
            q.y-=hoop*3.f;
            float loose=ss(-35,-68,q.z)*ss(35,-8,q.y);
            q.x*=1-.027f*loose;
        }
        section.p=h.kid||h.elder?q.xyz:crown::comb(q.xyz,h.man);
        section.r=std::max(q.w,.01f);
        if(h.who==FELIX){
            // Lift the undercoat where the part divides. A hollow
            // between the two descending locks lets light reach the brow.
            V& p=section.p;
            float gap=ss(25,48,p.x)*ss(78,61,p.x)*ss(43,65,p.z)*ss(80,56,p.y);
            float wing=ss(54,62,p.x)*ss(79,68,p.x)*ss(26,49,p.z)*ss(78,46,p.y);
            p.y+=gap*14.21f+wing*11.71f;
            p.z-=gap*3.73f;
            p.x+=wing*1.62f;
            section.r*=1-.339f*gap-.191f*wing;
            float crown=ss(86,130,p.y)*ss(76,33,p.z)*ss(-35,25,p.x);
            p.y-=4.74f*crown;
            float loop=ss(64,88,p.z)*ss(80,101,p.y)*ss(38,6,fabsf(p.x));
            p.z-=3.14f*loop;
        }else if(h.who==JUNE){
            V& p=section.p;
            float sweep=ss(54,78,p.z)*ss(34,16,p.x)*ss(-67,-39,p.x);
            float heavy=sweep*ss(64,35,p.y)*ss(-9,19,p.y)*ss(4,-18,p.x)*ss(93,72,p.z);
            float split=sweep*ss(60,30,p.y)*ss(13,26,p.y)*ss(73,81,p.z);
            // The underside bends up before it reaches the eyebrow.
            // The much thinner return crosses the open triangle.
            p.y+=heavy*1.65f+split*1.09f;
            p.x+=split*2.37f;
            // The gathered sections lie between ear and skull. At the
            // temples the loose curl falls in front of the upper rim.
            float tuck=bell((p.y-12)/15.f,(p.z+14)/14.f)*ss(-56,-76,p.x);
            p.x+=tuck*4.17f;
            p.y+=tuck*2.71f;
            float curl=bell((p.y+4)/29.f,(p.z-13)/11.4f)*ss(-55,-73,p.x);
            p.x-=curl*3.31f;
            section.r*=1-.14f*tuck+.091f*curl;
            float divot=bell((p.x-24)/13.2f,(p.y-71)/14.f)*ss(47,72,p.z);
            p.y+=2.54f*divot;
            p.x-=1.11f*divot;
            float crest=ss(54,75,p.z)*ss(72,92,p.y)*ss(-22,7,p.x);
            p.z-=3.47f*crest;
            section.r*=1-.061f*split+.129f*ss(-44,-61,p.y);
        }
    }
    V fittedHair(V p)const{
        StrandSection section{};
        fitSection(section,four(p,1.f));
        return section.p;
    }
    void lock(const vector<Q>& keys,float flat=.54f,int strands=6,int n=29,V guide={},float gain=1,bool shaped=false,bool custom=false){
        followers.gather(g,looseSince);
        // Each parting is combed outwards from its middle, parallel
        // transporting a ribbon section so a wave cannot flip mid curl.
        vector<StrandSection> field(n+1);
        for(int j=0;j<=n;j++){
            Q q=spline(keys,float(j)/n);
            // Explicitly measured short ends already include the curvature
            // of the final cut. Build their tangent frames in the same space.
            if(custom){
                field[j].p=q.xyz;field[j].r=std::max(q.w,.01f);
                continue;
            }
            fitSection(field[j],q,shaped);
        }
        if(h.who==JUNE&&custom&&combType==LOOP){
            bool lower=keys[1].x< -74;
            for(auto& q:field){
                V& p=q.p;
                if(lower){
                    // Gather the lower coil against the elastic. It should
                    // read as an oblique band behind the side of her head.
                    float curl=bell((p.x+107)/24.f,(p.y-108)/22.f);
                    float toe=bell((p.x+93)/16.f,(p.y-83)/18.f);
                    p+=V{17.79f,4.31f,-11.16f}*curl+V{3.37f,2.61f,-2.19f}*toe;
                    q.r*=1-.171f*curl-.118f*toe;
                }else{
                    p-=V{1.19f,5.87f,2.88f}*ss(125,155,p.y);
                }
            }
        }else if(h.who==JUNE&&custom&&combType==PLAIN&&keys.front().x<0){
            for(auto& q:field){
                V& p=q.p;
                p+=V{4.86f,-3.25f,.13f}*bell((p.x+83)/22.f,(p.y-84)/21.f)*bell((p.z+16)/36.f,0);
            }
        }else if(h.who==FELIX&&custom&&combType==TUFT){
            for(auto& q:field){
                V& p=q.p;
                float root=ss(72,85,p.y)*ss(115,96,p.y);
                float edge=ss(-28,-56,p.x);
                float side=ss(-43,-76,p.x);
                p.z-=3.39f+edge*13.63f+5.94f*side;
                p.x+=edge*4.741f+side*10.46f;
                p.y+=root*1.7f-3.63f*side+3.12f*ss(91,68,p.y);
                q.r*=.916f-.163f*edge-.163f*side;
                float wave=bell((p.x+39)/16.f,(p.y-112)/24.f);
                float peak=bell((p.x+15)/21.f,(p.y-124)/16.f);
                float base=bell((p.x+24)/27.f,(p.y-69)/16.f);
                p+=V{6.12f,-.73f,-6.39f}*wave+V{-1.74f,-5.91f,-11.61f}*peak
                   +V{1.33f,.67f,-6.22f}*base;
            }
        }else if(h.who==FELIX&&custom&&combType==CREST){
            for(auto& q:field){
                V& p=q.p;
                float end=ss(38,96,p.x);
                p.x-=12.39f*end;
                p.z-=4.19f+21.68f*end;
                p.y-=.89f+3.51f*ss(33,61,p.x);
                float mid=bell((p.x-23)/21.f,(p.y-123)/17.f);
                p+=V{1.79f,-1.67f,-3.15f}*mid;
                q.r*=.891f-.19f*end;
            }
        }else if(h.who==FELIX&&!(custom&&combType==ROLL)){
            // Roll the front toward the root. Let the narrow hook sit a
            // little farther back than the larger curl above the part.
            for(auto& knot:field){
                V& p=knot.p;
                float crest=ss(62,85,p.y)*ss(125,108,p.y);
                float curl=ss(-42,-12,p.x)*ss(77,48,p.x);
                float rake=ss(46,92,p.z);
                float turn=crest*curl*rake;
                p.z-=turn*(7.22f+3.57f*ss(10,36,p.x));
                p.y-=turn*(.71f+2.03f*ss(17,43,p.x));
                float rim=ss(49,75,p.z)*ss(77,92,p.y)*ss(114,95,p.y);
                p.z-=rim*ss(7,31,p.x)*ss(72,58,p.x)*2.17f;
                if(!custom&&combType==CREST)
                    p+=V{-3.18f,-1.67f,-1.09f}*bell((p.x-70)/17.f,(p.y-106)/11.f)*ss(19,53,p.z);
                if(!custom&&combType==FLARE)
                    p+=V{-1.91f,.31f,-1.46f}*bell((p.x-61)/13.f,(p.y-52)/14.f)*ss(23,51,p.z);
                // Bunch the short ends on the left into two distinct curls.
                float tuft=bell((p.x+45)/24.f,(p.y-93)/22.f)*ss(43,69,p.z);
                p.x-=3.81f*tuft;
                p.y-=1.36f*tuft;
                p.z+=3.63f*tuft;
                if(custom&&combType==FLARE)
                    p+=V{1.6f,3.61f,-1.52f}*bell((p.x-59)/19.f,(p.y-64)/18.f)
                      +V{-7.68f,-4.96f,-3.62f}*bell((p.x-79)/16.f,(p.y-88)/15.f);
                if(combType==PLAIN&&p.z>0)
                    p+=V{-1.4f,1.87f,-4.81f}*bell((p.x-65)/14.f,(p.y-44)/16.f)*ss(0,34,p.z);
            }
        }
        if(!h.kid&&!h.elder){
            // Smooth variation in bending stiffness over a small length
            // of the guide, leaving roots and moving tips stationary.
            int passes=h.man?(custom?1:0):(combType==BANGS||combType==PART?2:1);
            for(int i=0;i<passes;i++){
                V last=field.front().p;
                for(int j=1;j<n;j++){
                    V p=field[j].p;
                    field[j].p=.22f*(last+field[j+1].p)+.56f*p;
                    last=p;
                }
            }
        }
        // Corrections in the skull frame precede parallel transport,
        // twist, tapered ends and the volume that shades the forehead.
        if(++lockIndex>300)throw std::runtime_error("Too many hair partings");
        if(record){
            for(int j=0;j<=n;j++)
                record->push_back({lockIndex,j,n,combType,custom,field[j].p,field[j].r,flat});
        }
        if(h.detail&&h.detail->style){
            const auto& offset=h.detail->style->offsets;
            // A shared volume can dress both the compact and the full
            // geometry. Evaluate it on the moving guides before winding
            // the individual fibres. A study can also supply a complete
            // list of station displacements in place of the volume.
            if(offset.empty()&&followers.nodes){
                for(int j=0;j<=n;j++){
                    auto& q=field[j];
                    Q k=h.detail->style->guide(lockIndex,float(j)/n);
                    q.p+=followers.change(q.p).o+k.xyz;
                    q.r*=expf(k.w);
                }
            }else{
                if(station+n>=offset.size())throw std::runtime_error("Not enough hair stations");
                for(auto& q:field){
                    Q k=offset[station++];
                    q.p+=k.xyz;
                    q.r*=expf(k.w);
                }
            }
        }
        if(shade){
            for(int j=0;j<n;j+=2){
                auto& a=field[j];
                auto& b=field[std::min(n,j+2)];
                shade->span(a.p,b.p,(a.r+b.r)*.5f);
            }
        }
        if(len(guide)<.1f)guide=axis(field[n/2].p);
        for(int sign:{-1,1}){
            V v=guide;
            for(int j=n/2;j>=0&&j<=n;j+=sign){
                auto& q=field[j];
                q.d=unit(field[std::min(j+1,n)].p-field[std::max(0,j-1)].p);
                q.u=unit(cross(v,q.d),X);
                v=q.v=unit(cross(q.d,q.u),Z);
            }
        }
        const float phase=rng.range(1,39);
        auto dye=pigment(rng.range(.79f,1.34f)*gain);
        Dice fiber{uint32_t(phase*1223491)+8131};
        float turn=fiber.range(-.24f,.25f);
        float whorl=fiber.range(2.36f,5.61f);
        for(int j=0;j<=n;j++){
            auto& q=field[j];
            float t=float(j)/n;
            float twist=turn*sinf(whorl*t+phase);
            q.u=rot(q.u,q.d,twist);
            q.v=rot(q.v,q.d,twist);
        }
        auto emit=[&](V p,V normal,V tangent,Paint pigment,float u,float v,float spin){
            if(shaped&&gain<.79f&&pigment.rough<.5f) pigment.rough=.558f;
            V t=g.f.normal(tangent);
            int family=custom&&combType==FLARE?10:custom&&combType==LOOP?(keys[1].x< -74?12:11):
                       h.who==FELIX&&combType==PLAIN?9:int(combType);
            if(custom&&h.man&&combType==TUFT)family=17;
            if(custom&&h.man&&combType==CREST)family=18;
            if(custom&&h.man&&combType==ROLL&&keys[1].y>82)family=18;
            if(custom&&h.who==JUNE&&combType!=LOOP)
                family=combType==BANGS?13:combType==PART?14:keys[0].x<0?15:16;
            // Preserve the tangent direction. Its length stores a
            // bounded optical density, combed with the moving lock.
            if(!h.kid&&!h.elder){
                auto& coat=h.man?crown::waveShade:crown::knotShade;
                float logGain=coat.sample(p,family,v,lockIndex);
                float gain=logGain/sqrtf(1+1.396f*logGain*logGain);
                t*=1+.426f*gain;
                pigment.c*=1+.271f*gain;
            }
            Vertex pt(p,pigment,Q{u+64*family,v,t.x,t.y},normal);
            pt.c.w=t.z;
#ifdef JF_TAKE
            // Negative chart addresses identify locks in the study light.
            pt.p.w+=float(lockIndex)/1024.f;
#else
            if(h.detail&&h.detail->style&&!h.kid&&!h.elder){
                const auto& tone=crown::undertone(h.man);
                V change=tone.colour(p,lockIndex,v)+1.257f*tone.sheen(lockIndex,v,spin);
                change=simd_clamp(change,V{-2.6f,-2.6f,-2.6f},V{2.6f,2.6f,2.6f});
                // Store the uncoloured red intensity alongside roughness.
                // The exported and ray-traced pigment includes the tint.
                pt.n.w=-(1.f+roundf(2048*pt.c.x)+pt.n.w);
                pt.c.xyz*=1.f+change*.207f;
            }
#endif
            return pt;
        };
        g.patch(strands<7?15:24,n,[&](float u,float t){
            int j=int(roundf(n*t));auto& q=field[j];
            float a=u*tau;
            float ca=cosf(a),sa=sinf(a);
            V radial=q.u*sa+q.v*(ca*flat);
            float wave=.056f*sinf(5*a+phase+t*4)+.028f*cosf(8*a+t*5);
            float waves=1+wave*(h.who==FELIX?.39f+.61f*ss(.047f,.34f,t):1.f);
            V p=q.p+radial*(q.r*waves);
            float dr=field[std::min(n,j+1)].r-field[std::max(0,j-1)].r;
            float length=std::max(.8f,len(field[std::min(n,j+1)].p-field[std::max(0,j-1)].p));
            V normal=unit(q.u*(sa*flat)+q.v*ca-q.d*(.5f*dr/length));
            if(h.kid||h.elder)return emit(p,normal,q.d,dye.tint(.72f+.28f*ss(.015f,.27f,t)),phase+u,t,u);
            // Comb the reflection around the actual curved section. A
            // centre-line tangent would catch the key across the full
            // width, joining adjacent locks into a single large highlight.
            auto radialAt=[&](int i){
                auto& station=field[i];
                return station.r*(station.u*sa+station.v*(ca*flat));
            };
            V drad=radialAt(std::min(n,j+1))-radialAt(std::max(0,j-1));
            V flow=unit(q.d+drad*(.537f/length));
            float part=.47f+.53f*powf(fabsf(ca),.51f);
            float tip=.763f+.237f*ss(1,.836f,t);
            Paint veil=dye.tint(part*tip*(.39f+.61f*ss(.016f,.279f,t)));
            veil.rough=.26f+.19f*fabsf(ca);
            if(shaped&&gain<.79f)veil.rough=.542f+.038f*fabsf(ca);
            return emit(p,normal,flow,veil,phase+u,t,u);
        },true,-1);
        // A few raised ribbons define the ridge where a curl opens to
        // the ceiling. Their tangents and the twist follow the guide.
        // The tight return has a second, shorter group at its crown.
        if(custom&&!h.kid&&!h.elder){
            bool roll=h.man&&combType==ROLL;
            bool sweep=h.man&&(combType==TUFT||combType==CREST||combType==FLARE);
            bool fringe=!h.man&&(combType==PART||combType==BANGS);
            bool bun=!h.man&&combType==LOOP;
            bool wave=roll&&keys.front().y<74&&keys.front().x>-12&&keys.front().x<9;
            int count=wave?2:roll||fringe||sweep||bun?1:0;
            for(int r=0;r<count;r++){
                bool main=r==0;
                float tilt=main?(wave?-.488f:-.171f):.123f;
                if(sweep||fringe)tilt+=.46f*sinf(phase);
                float start=wave?.094f:roll?.137f:.056f,end=wave?.976f:roll?.884f:.894f;
                if(!main){start+=.165f;end-=.019f;}
                float peak=(main?.966f:.512f)*(roll?1.273f:fringe?.819f:.803f);
                g.patch(6,n,[&](float u,float t){
                    auto& q=field[int(roundf(t*n))];
                    float a=tilt+.123f*sinf(t*5.81f+phase*.317f)+.036f*sinf(11.79f*t+phase);
                    float ca=cosf(a),sa=sinf(a),x=2*u-1;
                    V normal=unit(q.u*(sa*flat)+q.v*ca);
                    V side=unit(q.u*ca-q.v*(sa*flat));
                    float w=ss(start,start+.181f,t)*ss(end,end-.161f,t);
                    float height=w*(main?.842f:.57f)-.092f;
                    float width=peak*ss(.13f,1.52f,q.r);
                    V p=q.p+q.r*(q.u*sa+q.v*(ca*flat))+normal*height;
                    p+=width*(.062f+.938f*w)*(side*x+normal*(.158f-.319f*x*x));
                    Vertex v=emit(p,unit(normal+side*(x*.286f)),q.d,dye,phase+u*.04f,t,a/tau);
                    v.uv.x=64.f*(h.man?20:21)+(wave?8:0)+2*r+u;
                    return v;
                },false,-1);
            }
        }
        // A second set of tapered individual fibres breaks the silhouette.
        // The cross section is a thin lenticular ribbon, feathered towards
        // the tip. It follows the same comb and keeps its own highlights.
        // Small locks sit proud of the comb, exposing a shadow line at
        // the join. A second population of single hairs parts from the
        // clump, then either rejoins it or breaks the silhouette.
        // Keep the short turn above June's brow together. Its fine
        // ends follow the heavy section, leaving the gap between locks.
        // The tips below the part drift away from the heavy lock,
        // spring forward, then turn back towards the finer ends.
        // Derive their paths from its transported frame so the gaps
        // stay open even in profile.
        if(h.who==JUNE&&custom&&combType==PART&&keys.front().y>90&&keys.back().y<28&&keys.back().z>70){
            for(int i=0;i<3;++i){
                const float lift=i==0?1.761f:i==1?2.038f:.64f;
                const float width=i==0?.176f:i==1?.086f:.118f;
                g.patch(3,n,[&](float u,float t){
                    auto& q=field[int(roundf(t*n))];
                    float side=ss(.212f+.042f*i,.64f,t)*ss(.972f,.821f-.04f*i,t);
                    float x=2*u-1;
                    float r=width*ss(.128f,.243f,t)*ss(.985f,.782f,t);
                    float drift=.57f*sinf(t*10.34f+i*.71f)*side;
                    V p=q.p+q.u*(q.r*(.836f+.183f*side)+lift*side+r*x)+q.v*(q.r*flat*.277f+drift+r*(1.f-x*x));
                    return emit(p,unit(q.v+q.u*(.576f*x+.183f)),q.d,dye,phase+u*.004f,t,.229f);
                });
            }
        }
        bool tucked=h.who==JUNE&&(combType==BANGS||combType==PART)&&keys.back().z>54;
        int fibers=std::max(6,int(strands*2.43f));
        for(int i=0;i<fibers;i++){
            float a0=(float(i)+fiber())/fibers*pi*1.37f-pi*.685f;
            bool bundle=i%6==1;
            bool stray=!bundle&&(i%4==2||i==0||i==fibers-1);
            float lift=fiber.range(.946f,1.154f),drift=fiber.range(-.338f,.338f);
            float loose=bundle?fiber.range(.64f,2.12f):
                        stray?fiber.range(2.28f,h.man?8.74f:7.4f):fiber.range(.14f,1.47f);
            float thick=bundle?fiber.range(.61f,1.34f):
                        stray?fiber.range(.093f,.205f):fiber.range(.127f,.32f);
            float wave=fiber.range(2.64f,8.8f),offset=fiber.range(0,tau);
            if(custom&&combType==TIP)thick*=.31f;
            float breakoff=fiber.range(.34f,.943f);
            float noise=fiber.range(.2f,.92f);
            float travel=stray?fiber.range(.87f,1.083f):1.f;
            auto tone=pigment(fiber.range(.62f,1.72f)*gain*(stray?1.12f:1));
            bool exposed=combType==PART||combType==BANGS||combType==ROLL||custom;
            int cuts=n>24?n*2/3+1:n;
            if(highDetail&&exposed&&(stray||bundle))cuts=n;
            g.patch(bundle?4:2,cuts,[&](float u,float t){
                float k=std::min(1.f,t*travel)*n;
                int j=std::min(n-1,int(k));auto& l=field[j];auto& r=field[j+1];
                auto p=mix(l.p,r.p,k-j),d=mix(l.d,r.d,k-j),U=mix(l.u,r.u,k-j),V0=mix(l.v,r.v,k-j);
                p+=d*(fmaxf(t*travel-1,0)*76.4f);
                float rad=mix(l.r,r.r,k-j);
                float a=a0+drift*sinf(t*wave+offset);
                float sa=sinf(a),ca=cosf(a);
                V normal=unit(U*(sa*flat)+V0*ca);
                V axis=unit(U*ca-V0*(sa*flat));
                float puff=bell((t-breakoff)/.316f)*ss(0,.36f,t);
                float reach=(.64f*sinf(pi*t)+.5f*puff);
                if(shaped)reach*=ss(.01f,.399f,t)*(combType==ROLL?.561f:combType==FLARE?.856f:1.f);
                if(combType==TIP)reach*=.43f+.31f*ss(.842f,.268f,t);
                if(h.who==FELIX)reach*=ss(.028f,.259f,t)*.713f;
                if(h.kid)reach*=ss(0,7,rad);        // on her thin strands a stray hair stays close
                if(tucked)reach*=1-.884f*ss(.406f,.713f,t);
                if(custom)reach*=combType==TIP?.18f:.48f*ss(1,.67f,t)+.23f;
                V center=p+rad*(sa*U+ca*V0*(flat*lift))+loose*reach*
                    (normal+axis*(noise*cosf(t*wave+offset)+.21f*sinf(2.1f*t*wave)));
                float x=2*u-1;
                float size=thick*(h.kid||h.elder?1.f:.847f)*(.048f+.952f*ss(1,.72f,t)*ss(.0f,.21f,t));
                V edge=center+size*(axis*x+normal*(.68f*(1-x*x)));
                V flow=unit(d+axis*(cosf(t*wave+offset)*drift*.44f));
                return emit(edge,unit(normal+axis*x*(tucked?.677f:.882f)),flow,tone,phase+a0+u*(bundle?.036f:.004f),t,a/tau);
            });
        }
        looseSince=g.v.size();
        if constexpr(!highDetail)return;
        // Finer divided ends and individual strands catch the light
        // across the broadest sections of the comb. Angle and wave
        // phase are fixed at the follicle for the life of the shot.
        Dice single{uint32_t(phase*4947301.113f)+2119};
        int fineCount=std::max(5,int(1.97f*strands));
        for(int i=0;i<fineCount;i++){
            float angle=pi*1.124f*((i+single())/fineCount-.5f);
            float offset=single.range(-.255f,.255f);
            float wave=single.range(2.54f,9.88f);
            float bias=single.range(.18f,tau);
            float breakoff=single.range(.21f,.86f);
            float sweep=single.range(-.29f,.34f);
            float puff=single.range(.58f,1.82f);
            float height=single.range(.494f,1.44f)*(i==2?2.23f:1);
            float radius=single.range(.041f,.11f);
            float wavelet=single.range(-.138f,.173f);
            auto color=pigment(gain*single.range(.92f,2.22f));
            g.patch(1,std::max(12,n*2/3),[&](float u,float t){
                float k=t*n;
                int j=std::min(n-1,int(k));
                auto& l=field[j];auto& r=field[j+1];
                V U=mix(l.u,r.u,k-j),W=mix(l.v,r.v,k-j),d=mix(l.d,r.d,k-j);
                float theta=wave*t+bias;
                float a=angle+offset*sinf(theta)+wavelet*sinf(1.938f*theta+1.09f);
                float sa=sinf(a),ca=cosf(a);
                float phaseLift=bell((t-breakoff)/.21f);
                float open=ss(.026f,.206f,t)*ss(1,.862f,t);
                float outward=height*(.64f+puff*phaseLift)*open;
                if(shaped)outward*=ss(0,.372f,t)*(combType==ROLL?.741f:1.f);
                if(combType==TIP)outward*=.568f;
                if(h.who==FELIX)outward*=.719f;
                if(tucked)outward*=1-.734f*ss(.467f,.693f,t);
                if(custom)outward*=combType==TIP?.18f:tucked?.283f:.429f;
                float width=mix(l.r,r.r,k-j);
                V normal=unit(U*(sa*flat)+W*ca);
                V axis=unit(U*ca-W*(sa*flat));
                V core=mix(l.p,r.p,k-j)+width*(U*sa+W*(ca*flat));
                core+=outward*(normal+axis*(sweep*cosf(theta)));
                float v=2*u-1;
                V pos=core+axis*(v*radius*(.093f+.907f*open));
                V tangent=unit(d+axis*offset*.58f*cosf(theta));
                return emit(pos,unit(normal+axis*v*(tucked?.23f:.433f)),tangent,color,phase+angle+u*.00125f,t,a/tau);
            });
        }
        looseSince=g.v.size();
    }
    float line(float a)const{
        float q=fabsf(a);
        // Widow's peak, temples, sideburn in front of the ear and nape.
        static constexpr P data[]={{0,63},{.42,68},{.81,57},{1.02,44},{1.25,13},{1.36,-10},
            {1.52,4},{1.71,7},{1.9,-18},{2.1,-48},{2.55,-62},{pi,-63}};
        if(h.who==JUNE){
            static constexpr P temples[]={{0,66},{.5f,68},{.95f,53},{1.19f,26},
                {1.31f,5},{1.43f,17},{1.62f,23},{1.83f,13},{1.95f,-9},
                {2.18f,-41},{2.51f,-55},{pi,-57}};
            return profile(temples,q)+1.13f*sinf(9*a)+.41f*sinf(17*a);
        }
        if(h.who==FELIX){
            static constexpr P hairline[]={{0,71.47f},{.276f,73.14f},{.55f,71.89f},{.752f,68},
                {.925f,56.19f},{1.092f,34.41f},{1.27f,10.28f},{1.396f,-21.017f},{1.56f,6},
                {1.77f,8},{1.94f,-24},{2.17f,-49},{2.5f,-61},{pi,-63}};
            return profile(hairline,q)+.867f*sinf(7*a)+.39f*sinf(17*a);
        }
        return profile(data,q)+1.4f*sinf(7*a)+.61f*sinf(18*a)+(h.elder?11*ss(1,.3f,q):0);
    }
    V dome(float a,float t,float lift=0)const{
        if(h.who==JUNE)return comb(a,t,lift);
        float low=line(a);
        float b=mix(asinf((low-6)/103.f),pi*.5f,t);
        float y=6+103*sinf(b);
        float co=cosf(b);
        float k=ss(0,.19f,t);
        float p=h.elder?3.4f:h.man?4.34f:11.f;
        float x=(80.6f+(h.elder?6.f:1.7f)+k*p)*co*sinf(a);
        float z=-9+(94.5f+k*p)*co*cosf(a);
        y+=p*sinf(b)*k;
        V pos={x,y,z};
        if(h.man&&!h.elder){
            float shingle=ss(-.13f,-.76f,cosf(a))*ss(47,-48,y);
            pos.z+=14.46f*shingle;pos.x*=.951f-.043f*shingle;
        }
        if(t<.115f){
            float sk=sinf(a)*h.width(low);
            V root=V{sk,low,h.contour(sk,low,cosf(a))};
            root-=axis(root)*(h.kid?1.97f:2.1f);
            pos=mix(root,pos,ss(-.016f,.115f,t));
        }
        return pos+lift*axis(pos);
    }
    void roots(){
        g.patch(142,46,[&](float u,float t){
            float a=(u-.5f)*tau;
            V p=dome(a,t,-.18f);
            // Keep the lining above the occipital ridge. The shorter
            // cut lies close enough to the skull for a sliver of skin
            // to show between two waves as the rim light passes.
            if(highDetail&&h.who==FELIX&&cosf(a)<-.12f&&p.y<20){
                float c=-root(1-sq(p.x/std::max(1.f,h.width(p.y))));
                float depth=h.contour(p.x,p.y,c)-1.94f;
                float miss=p.z-depth;
                float under=ss(-.19f,-.7f,cosf(a))*ss(19,4,p.y)*ss(.01f,.061f,t);
                p.z-=under*.5f*(miss+root(miss*miss+1.21f));
            }
            V d=g.f.normal(unit(dome(a,t+.008f)-dome(a,t-.008f)));
            auto q=Vertex(p,pigment(.84f),Q{u*10,t,d.x,d.y});
            q.c.w=d.z;
            return q;
        },true);
    }
    void sweep(){
        for(int j=0;j<36;j++){
            float a=tau*(float(j)/36-.5f)+rng.sym()*.033f;
            float k=rng.range(.9f,1.18f),shift=rng.sym()*.048f;
            vector<Q> c;
            for(int i=0;i<=8;i++){
                float t=float(i)/8;
                float dir=a+(.12f+shift+.51f*sinf(a))*sinf(pi*t);
                V p=dome(dir,t*mix(.61f,1.17f,ss(-1,.9f,cosf(a))));
                V goal=V{-6+17*sinf(a+.42f),102+12*cosf(a),-68+13*cosf(a)}+top;
                V normal=axis(p);
                p=mix(p,goal,ss(.46f,1,t));
                p+=normal*(6.f*sinf(t*pi)-2.8f*cosf(t*pi*.5f));
                c.push_back(four(p,(3.f+7.95f*powf(sat(sinf(pi*t)),.48f))*k));
            }
            lock(c,.39f,6,28,axis(c[2].xyz));
        }
    }
    void knot(V center,float radius){
        center+=top;
        Scope bun(g,Frame{center}.turn(Z,-.19f).turn(X,-.44f));
        g.oval({0,0,0},{radius*1.08f,radius*.86f,radius*.91f},pigment(.78f),44,30);
        for(int i=0;i<14;i++){
            float angle=tau*i/14+rng.sym()*.09f;
            V d=X*cosf(angle)+Z*sinf(angle),perp=cross(Y,d);
            float size=radius*rng.range(.89f,1.14f);
            float roll=rng.range(.49f,1.02f);
            vector<Q> keys;
            for(int j=0;j<=9;j++){
                float t=j/9.f,b=mix(-1.2f,2.06f,t);
                V v=rot(d,Y,roll*(t-.5f));
                V p=(v*(.44f+.62f*cosf(b))+.86f*Y*sinf(b)+.1f*perp*sinf(t*tau))*size;
                keys.push_back(four(p,size*(.125f+.165f*root(sinf(pi*t)))));
            }
            lock(keys,.59f,8,29,d,1.07f);
        }
        // Short, loosely wound outer loops break up the silhouette.
        if constexpr(highDetail){
            Dice tips{center.x<0?49376u:68335u};
            for(int i=0;i<77;i++){
                float a=tips.range(0,tau),reach=tips.range(.92f,1.23f);
                V radial=X*cosf(a)+Z*sinf(a),perp=cross(radial,Y);
                V curl=Y*tips.range(-.28f,.53f)+radial*reach;
                V head=radius*curl;
                V slip=perp*tips.range(3,12)+Y*tips.range(3.5f,9.77f);
                g.curve({four(head*.53f,.61f),four(head+perp*7,.31f),
                     four(head+slip+radial*2.41f,.25f),four(head+slip*1.77f-radial*4,.133f),
                     four(head*.74f+slip*1.886f,.037f)},pigment(tips.range(.91f,1.74f)),17,4,Y);
            }
        }
        for(int i=0;i<17;i++){
            float a=rng.range(0,tau);
            V d=X*cosf(a)+Z*sinf(a);
            V root=radius*d*.46f;
            V p=radius*Y*rng.range(.64f,.93f)+root;
            V q=p+Y*rng.range(5,23)+cross(Y,d)*rng.range(-19,24);
            g.curve({four(root,.85f),four(p,.76f),four(q,.245f),four(q+17*d+Y*rng.range(-12,4),.03f)},pigment(rng.range(.85f,1.72f)),22,5,d);
        }
    }
    // The swept sections all finish at the same tie behind the crown.
    // Work on an ellipsoid to let the hair turn around the skull, including
    // the short, nearly horizontal runs just behind each ear.
    static V tieAxis(){return unit(V{-.207f,.694f,-.706f});}
    V comb(float a,float t,float extra=0)const{
        float y=line(a);
        float x=sinf(a)*h.width(y);
        V root={x,y,h.contour(x,y,cosf(a))};
        V radii={84.35f,114.f,99.34f},center={0,7,-9};
        V from=unit((root-center)/radii),to=tieAxis();
        float arc=acosf(std::clamp(dot(from,to),-1.f,1.f));
        V crosswise=unit(cross(from,to));
        V u=rot(from,crosswise,t*arc);
        float pull=sinf(t*pi);
        float torque=.021f+.186f*sinf(a)+.068f*sinf(a*3+.34f);
        u=rot(u,to,torque*pull);
        float crest=ss(.56f,.99f,u.y)*ss(-.85f,.16f,u.z);
        float part=ss(.21f,.81f,u.y)*ss(.13f,.76f,u.z);
        V p=center+radii*u;
        float back=ss(-.06f,-.77f,u.z)*ss(18,-35,p.y);
        p.y+=7.28f*back;
        p.z+=3.37f*back;
        p.x*=1.f-.073f*back;
        p.y+=crest*4.89f-part*3.87f;
        p.z-=part*6.78f;
        V normal=unit(u/radii);
        float lift=ss(.0f,.239f,t);
        p=mix(root-2.6f*axis(root),p,lift)+normal*extra;
        p+=top*ss(.58f,.969f,t);
        return p;
    }
    // Sweeps above the ear start out nearly horizontal and turn up on
    // the back of the skull. Vary their widths independently at the tie.
    void sideRolls(){
        for(float s:{-1.f,1.f}){
            V outward=unit(s*X-Z*.317f),behind=unit(s*X-Z*.78f);
            V travel=top*.73f;
            auto end=[&](float x,float y,float z,float r){
                return four(V{s*x,y,z}+travel,r);
            };
            lock({Q{s*62,31,35,2},Q{s*75,34,24,15},Q{s*81,46,-4,15.9f},Q{s*76,63,-31,16},
                Q{s*61,85,-52,11},end(39,98,-61,8),end(10,107,-66,.073f)},.61f,11,38,outward,.893f);
            lock({Q{s*61,23,22,3},Q{s*78,26,12,9},Q{s*82,29,-10,10.21f},
                Q{s*81,35,-38,13.2f},Q{s*70,51,-58,11.41f},Q{s*55,74,-69,8.63f},
                end(29,93,-73,6),end(3,105,-71,.085f)},.642f,11,43,outward,.994f);
            lock({Q{s*62,14,9,1},Q{s*77,23,-7,5.33f},Q{s*82,23,-27,8},
                Q{s*80,28,-43,5.6f},Q{s*63,49,-66,4.3f},end(41,79,-76,.073f)},.59f,8,33,outward,1.17f);
            // The helix sits in front of these layers.
            lock({Q{s*49,-2,-26,.1f},Q{s*73,1,-34,12},Q{s*75,15,-52,15},
                  Q{s*67,29,-69,14},Q{s*54,49,-84,12.6f},
                  end(35,72,-88,9),end(9,96,-76,.083f)},.611f,10,39,behind,.92f);
            lock({Q{s*47,-12,-21,.05f},Q{s*64,-17,-43,8.14f},Q{s*69,-6,-58,14},
                  Q{s*63,11,-76,13.31f},Q{s*48,33,-93,13.47f},
                  Q{s*38,56,-92,11.77f},end(26,73,-85,6),end(6,95,-77,.097f)},.63f,10,42,behind,1.08f);
            lock({Q{s*34,-23,-25,.074f},Q{s*52,-32,-49,7.81f},Q{s*58,-24,-68,12.15f},
                  Q{s*55,-3,-86,12.2f},Q{s*48,17,-94,10.42f},
                  Q{s*39,41,-99,9},end(29,69,-90,5),end(10,89,-71,.17f)},.682f,10,41,behind,.921f);
            lock({Q{s*24,-37,-29,.16f},Q{s*39,-42,-63,9.63f},Q{s*47,-22,-83,12.54f},
                  Q{s*41,8,-99,11.1f},Q{s*36,34,-102,10.15f},
                  end(21,64,-97,8),end(7,91,-82,.093f)},.671f,11,39,-Z,.837f);
            lock({Q{s*66,45,28,1},Q{s*76,49,14,9.56f},Q{s*76,63,-7,12.83f},
                  Q{s*68,81,-31,11.19f},Q{s*55,92,-39,10},
                  end(40,103,-51,6),end(13,109,-62,.213f)},.694f,9,36,unit(s*X+Y),.91f);
        }
    }
    void upsweep(){
        g.patch(174,54,[&](float u,float t){
            float a=(u-.5f)*tau;
            V p=comb(a,t,-.18f);
            V d=g.f.normal(unit(comb(a,t+.004f)-comb(a,t-.004f)));
            Vertex q(p,pigment(.717f),Q{u*12,t,d.x,d.y});q.c.w=d.z;
            return q;
        },true);
        Dice style{28925};
        for(int i=0;i<30;i++){
            float a=(i/30.f-.5f)*tau+style.sym()*.028f;
            if(fabsf(a)>1.081f&&fabsf(a)<2.55f)continue;
            float wave=style.sym()*.077f;
            float puff=style.range(1.09f,5.34f);
            float spread=style.range(.841f,1.187f);
            float tint=style.range(.724f,1.17f);
            vector<Q> path;
            for(int j=0;j<=11;j++){
                float t=j/11.f;
                float bend=a+wave*sinf(pi*t);
                float ease=ss(.0f,.31f,t)*ss(1.f,.481f,t);
                V p=comb(bend,t,ease*puff-2.37f*(1-ease));
                float size=std::min(18.92f,len(comb(bend+.086f,t)-comb(bend-.086f,t))*.798f);
                path.push_back(four(p,(.83f+size*spread)*(.19f+.81f*ss(.0f,.241f,t))));
            }
            lock(path,.649f,8,33,axis(path[5].xyz),tint);
        }
        // Pick a few sections clear of their neighbours so the hollows
        // converge in perspective rather than reading as a solid cap.
        for(float a:{-2.76f,-2.34f,-2.101f,-1.923f,-1.713f,-1.522f,-1.273f,-1.074f,-.71f,
                     -.413f,-.27f,.1f,.6f,.973f,1.321f,1.49f,1.806f,2.05f,2.34f,2.63f}){
            if(fabsf(a)>1.17f&&fabsf(a)<2.61f)continue;
            float k=style.range(.61f,1.31f);
            float delta=style.range(-.128f,.131f);
            float amp=style.range(6.28f,12.26f);
            vector<Q> path;
            for(int j=0;j<=10;j++){
                float t=j/10.f;
                float lift=ss(.029f,.343f,t)*ss(.99f,.61f,t);
                V p=comb(a+delta*sinf(t*4.67f),t,amp*lift-2.3f*(1-lift));
                path.push_back(four(p,.04f+5.34f*k*root(lift)));
            }
            lock(path,.68f,6,31,axis(path[5].xyz),style.range(.78f,1.34f));
        }
    }
    void chignon(){
        // A tilted ring of overlapping rolls. The axis points through
        // the elastic, not vertically through the top of the head.
        V n=tieAxis(),side=unit(cross(n,X)),right=unit(cross(side,n));
        V center=V{-32.09f,130.86f,-85.48f}+top;
        auto radial=[&](float a){return cosf(a)*right+sinf(a)*side;};
        auto coil=[&](float a,float b){
            float section=1+.099f*cosf(3*a+.53f)+.073f*sinf(5*a-.617f);
            float r=(26.33f+16.86f*cosf(b))*section;
            float height=21.37f*sinf(b)+1.79f*sinf(a*2.f)+1.32f*cosf(a*5);
            return center+radial(a)*r+n*height;
        };
        auto tie=center-n*22.f;
        // Hair pulled through the elastic, continuous in the direction
        // of growth even on the back of the knot. Keep the last turn
        // below the larger loops so the tucked ends remain in shade.
        g.patch(86,34,[&](float u,float t){
            float a=u*tau,b=(t-.5f)*pi;
            V r=radial(a+t*.84f);
            V norm=r*cosf(b)+n*sinf(b);
            V p=tie+norm*(28.7f+1.37f*sinf(17*a-.41f*t));
            V direction=unit(cross(n,r));
            V d=g.f.normal(unit(fittedHair(p+direction)-fittedHair(p-direction)));
            V projected=fittedHair(p);
            norm=unit(fittedHair(p+norm)-projected);
            Paint shade(base*.59f,HAIR,.563f);
            Vertex v(projected,shade,Q{u*9+64,t,d.x,d.y},norm);v.c.w=d.z;
            return v;
        },true);
        auto save=rng;
        for(int i=0;i<12;i++){
            float s=i/11.f;
            float y=mix(-22.f,8.f,s);
            vector<Q> turns;
            for(int j=0;j<9;j++){
                float t=j/8.f;
                float a=t*3.67f+i*2.413f;
                V p=tie+radial(a)*(27.1f+3.11f*sinf(pi*t))+n*(y+7.4f*t);
                turns.push_back(four(p,.7f+4.3f*ss(0,.3f,t)*ss(1,.683f,t)));
            }
            lock(turns,.67f,6,37,n,.691f+.12f*s);
        }
        for(int i=0;i<10;i++){
            float a=tau*i/10+.19f;
            V out=radial(a);
            V p=tie-n*24+out*18;
            lock({four(p,2.7f),four(tie-n*18+out*28,6.07f),
                four(tie-n*6+radial(a+.27f)*30.4f,7.14f),
                four(tie+n*4+radial(a+.61f)*31.7f,6.81f),
                four(tie+n*9+radial(a+1.13f)*25.6f,.33f)},
                .581f,7,28,out,.764f);
        }
        rng=save;
        g.patch(112,48,[&](float u,float t){
            float a=u*tau,b=t*tau;
            V d=g.f.normal(unit(fittedHair(coil(a,b+.006f))-fittedHair(coil(a,b-.006f))));
            Vertex v(fittedHair(coil(a,b)),pigment(.71f),Q{64+u*9.2f,t,d.x,d.y});v.c.w=d.z;
            return v;
        },true);
        Dice style{242052};
        for(int i=0;i<15;i++){
            float base=tau*i/15.f+style.sym()*.084f;
            float turn=style.range(.376f,.983f);
            float load=style.range(.873f,1.21f);
            float reach=style.range(2.19f,7.38f);
            float end=style.range(2.53f,3.14f);
            vector<Q> wrap;
            for(int j=0;j<=13;j++){
                float t=j/13.f;
                float a=base+turn*(t-.5f);
                float b=mix(-1.73f,end,t);
                float edge=ss(0,.31f,t)*ss(1,.573f,t);
                V p=coil(a,b)+reach*edge*(cosf(b)*radial(a)+sinf(b)*n);
                float w=.29f+(6.83f+6.95f*ss(.21f,.74f,cosf(b)))*load*ss(0,.224f,t)*ss(1,.612f,t);
                wrap.push_back(four(p,w));
            }
            lock(wrap,.561f,10,35,unit(radial(base)+.62f*n),style.range(.76f,1.18f));
        }
        for(int i=0;i<6;i++){
            float start=i*1.041f;
            vector<Q> band;
            for(int j=0;j<=9;j++){
                float t=j/9.f;
                float a=start+1.74f*t,b=-1.19f+.31f*t+.26f*sinf(start);
                band.push_back(four(coil(a,b),.12f+5.31f*root(sinf(pi*t))));
            }
            lock(band,.67f,5,22,radial(start+.87f));
        }
        // Loose loops travel around the outside of the roll before
        // curving back in. A short tail escapes on the left.
        for(int i=0;i<23;i++){
            float a=style.range(0,tau),lift=style.range(8.2f,17.69f);
            float turn=style.range(.22f,.96f);
            V d=radial(a);
            V p=coil(a-.46f,-1.341f);
            V q=coil(a,.183f)+d*lift;
            V r=coil(a+turn,1.47f)+n*lift*.634f;
            V toe=coil(a+turn+.16f,2.83f)+ends*.17f;
            float w=style.range(.129f,.57f);
            g.curve({four(fittedHair(p),w),four(fittedHair(mix(p,q,.68f)+d*5.74f),w),
                    four(fittedHair(q),w*.863f),four(fittedHair(r),w*.61f),four(fittedHair(toe),.019f)},
                    pigment(style.range(.84f,1.61f)),34,4,d);
        }
        V fly=top+ends*.28f;
        // A couple of short irregular turns where the last loop of
        // the knot misses the elastic.
        lock({four(tie,3),four(V{-53,109,-68}+fly,5.36f),
              four(V{-76,94,-84}+fly,4.2f),four(V{-84,91,-91}+fly,2.16f),
              four(V{-85,96,-99}+fly,.042f)},.65f,7,34,unit(Y-Z),.839f);
        lock({four(tie,1),four(V{-59,112,-72}+fly,2.07f),
              four(V{-78,101,-91}+fly,2.774f),four(V{-87,98,-102}+fly,1.27f),
              four(V{-89,107,-103}+fly,.049f)},.56f,6,31,-Z);
        for(int i=0;i<11;i++){
            float k=style.sym();
            g.curve({four(fittedHair(tie),.421f),four(fittedHair(V{-64,104+k*9,-71}+fly),.41f),
                 four(fittedHair(V{-86+6*k,88+k*15,-93}+fly),.336f),
                 four(fittedHair(V{-89+9*k,83+k*22,-99}+fly),.027f)},pigment(style.range(.67f,1.32f)),27,4);
        }
        lock({four(tie,4),four(tie-X*26-Z*7,6),four(tie-X*42-Z*13-Y*10,6),
              four(V{-63,103,-104}+fly,3.36f),four(V{-74,109,-116}+fly,.039f)},.57f,9,32,-Z);
        // Three small loops skim the outside of the twist. Their roots
        // go under the tie, holding even at the limits of the head turn.
        for(int i=0;i<3;i++){
            float spin=2.31f*i+.49f;
            V axis=radial(spin);
            V peak=center+axis*(48.82f+2.83f*i);
            lock({four(tie,2.84f),four(peak-n*15-radial(spin+1.57f)*17,6.31f),
                  four(peak+axis*6.37f,7.15f),four(peak+n*21.7f-axis*3.71f,6.427f),
                  four(center+axis*31+n*34,3.82f),four(center+n*12,.06f)},.59f,8,36,axis,1.098f);
        }
        // The six raised arcs of the outer twist. Their ends run
        // back under the elastic. Keep the flyaways looser than the
        // centre of the roll without letting the whole thing uncoil.
        auto tucked=[&](V p,float width,float drift=0.f){
            return four(p+top+ends*drift,width);
        };
        auto saved=rng;
        V normal=unit(-X+Z*.74f);
        lock({tucked(V{-55,117,-63},1.1f),tucked(V{-61,123,-41},9.62f),
              tucked(V{-69,136,-34},13.33f),tucked(V{-72,148,-33},14.93f),
              tucked(V{-73,156,-39},14.98f),tucked(V{-78,159,-51},11.54f),
              tucked(V{-78,154,-61},8.39f),tucked(V{-61,147,-77},.31f)},.683f,14,44,normal,.91f,true,true);
        lock({tucked(V{-44,135,-59},.38f),tucked(V{-54,142,-38},5.43f),
              tucked(V{-67,152,-33},6.91f,.047f),tucked(V{-69,162,-38},6.02f,.068f),
              tucked(V{-73,167,-46},5.34f,.064f),tucked(V{-76,165,-59},3.17f),
              tucked(V{-74,156,-71},.17f)},.743f,9,39,normal,1.23f,true,true);
        lock({tucked(V{-22,129,-53},2.69f),tucked(V{-32,135,-34},13.81f),
              tucked(V{-34,147,-31},16.27f),tucked(V{-38,153,-33},15.98f),
              tucked(V{-44,158,-39},15.01f),tucked(V{-44,159,-53},13.22f),
              tucked(V{-41,154,-69},2.31f)},.813f,14,42,unit(Z+Y*.18f),1.23f,true,true);
        lock({tucked(V{-46,116,-71},1.31f),tucked(V{-70,121,-52},9.64f),
              tucked(V{-76,126,-51},12.48f),tucked(V{-82,132,-57},12.91f),
              tucked(V{-80,143,-67},11.83f),tucked(V{-74,154,-76},8.61f),
              tucked(V{-56,148,-87},.31f)},.687f,12,41,normal,.796f,true,true);
        lock({tucked(V{-56,105,-79},.48f),tucked(V{-77,106,-70},7.42f),
              tucked(V{-86,111,-69},12.16f),tucked(V{-89,122,-77},11.84f),
              tucked(V{-84,133,-85},9.39f),tucked(V{-78,143,-88},8.1f),
              tucked(V{-62,146,-94},1.52f)},.671f,12,37,normal,.94f,true,true);
        lock({tucked(V{-57,99,-96},1.12f),tucked(V{-76,94,-84},10.43f),
              tucked(V{-87,95,-83},15.71f),tucked(V{-93,104,-89},16.93f),
              tucked(V{-90,117,-96},13.2f),tucked(V{-80,132,-97},9.96f),
              tucked(V{-73,131,-88},.104f)},.832f,13,37,-X,.881f,true,true);
        lock({tucked(V{-61,104,-76},.57f),tucked(V{-81,86,-86},1.96f,.07f),
              tucked(V{-98,90,-84},1.87f,.16f),tucked(V{-109,107,-92},1.21f,.23f),
              tucked(V{-105,126,-101},.88f,.2f),tucked(V{-91,136,-98},.58f,.17f),
              tucked(V{-72,123,-82},.071f)},.71f,5,38,-X,1.18f,true,true);
        rng=saved;
    }
    void fringe(){
        // June's off-centre part rises clear of the crown. Preserve the
        // triangular opening above the eyebrow between the heavy sweep
        // and the narrow lock which falls back across it.
        V follow=ends*V{.28f,.21f,.31f};
        V near=unit(Z-X),far=unit(Z+X);
        lock({Q{23,84,44,8},Q{-3,90,51,23},Q{-39,74,57,23},
              Q{-63,44,44,17},Q{-72,13,25,10},Q{-71,-8,20,.18f}},.71f,14,38,Z,.84f);
        lock({Q{28,89,46,4},Q{-1,99,67,15},Q{-30,78,75,21},
              Q{-47,51,71,17},Q{-65,26,44,10},Q{-70,4,28,.08f}},.636f,22,46,Z,1.073f);
        lock({Q{26,95,49,4},Q{10,95,68,14},Q{-9,75,82,16.27f},
              Q{-28,51,80,10.69f},Q{-43,36,65,6.33f},Q{-63,22,51,2.64f},
              four(V{-70,7,27}+follow,.029f)},.593f,23,45,Z,1.13f);
        lock({Q{27,92,52,5},Q{27,88,72,10.14f},Q{15.16f,69.73f,82.8f,11.69f},
              Q{5.14f,48,86,6.43f},Q{-5.52f,35.44f,86,4.16f},Q{-12.7f,29.65f,84,2.07f},
              four(V{-20.24f,24.73f,82}+follow,.044f)},.615f,18,41,Z,.926f);
        lock({Q{19,99,46,2},Q{-9,96,72,9},Q{-35,73,76,11},
              Q{-53,47,64,8},Q{-65,25,49,4.31f},Q{-73,12,23,.17f}},.57f,13,38,Z,.927f);
        // A short, broken highlight rises across the part and separates
        // from the heavier section underneath it.
        lock({Q{24,91,49,1.6f},Q{14,101,69,5.33f},Q{-2,91,83,5.12f},
              Q{-17,71,88,3.78f},Q{-39,50,81,2.41f},four(V{-55,38,70}+follow,.049f)},.66f,9,36,Z,1.141f);
        lock({Q{21,93,52,2.34f},Q{11,91,77,5.44f},Q{-3,67,90,4.28f},
              Q{-20,48,91,3.17f},four(V{-39,34,78}+follow,.097f)},.6f,7,35,Z,.918f);
        // The outer edge of the sweep rejoins the temple just above the ear.
        lock({Q{3,96,45,3},Q{-31,89,60,15},Q{-56,66,55,17},
              Q{-71,37,39,13},Q{-76,16,19,9},Q{-74,-9,16,.17f}},.69f,14,38,near,1.08f);
        lock({Q{-35,82,52,4},Q{-57,57,62,9},Q{-69,36,47,9.41f},
              Q{-75,10,28,6},Q{-74,-13,17,.18f}},.59f,13,35,near,.87f);
        lock({Q{-13,74,75,2},Q{-32,51,81,7.4f},Q{-46,41,70,4.79f},
              Q{-60,30,58,2.43f},four(V{-70,19,39}+follow,.082f)},.41f,10,35,Z,1.07f);
        combType=PART;
        // Smaller counter-sweep. The first curve is under the parting.
        lock({Q{25,77,45,9},Q{44,80,57,19},Q{64,55,45,21},Q{75,24,31,14.64f},
              Q{76,2,27,8.54f},Q{73,-17,22,.093f}},.711f,15,38,far,.887f);
        lock({Q{23,93,51,5},Q{45,84,58,15},Q{65,58,44,17},Q{75,26,33,11},
              Q{75,7,31,5},Q{71,-19,26,.027f}},.65f,18,36,far,1.11f);
        lock({Q{29,91,58,4},Q{41,79,70,10.1f},Q{53,56,68,10.33f},
              Q{63,30,56,6.5f},Q{71,10,40,2.5f},four(V{74,-4,28}+follow,.042f)},.68f,14,39,far);
        lock({Q{28,92,58,3},Q{39,78,74,5.3f},Q{46,56,75,4.36f},
              Q{57,37,63,2.91f},four(V{67,19,54}+follow,.031f)},.51f,9,31,Z,.83f);
        combType=TIP;
        // The taper happens below the lobe. Let the two tips occupy
        // different depths so both silhouettes read on a three-quarter.
        for(float s:{-1.f,1.f}){
            float back=s<0?-1.36f:10.93f;
            V normal=unit(s*X+.53f*Z);
            V shift=ends*V{.84f,.88f,.89f};
            V tip=s<0?V{-64.53f,-77.91f,19.33f}:V{65.41f,-80.15f,43.38f};
            V bend=s<0?V{-61.98f,-54.93f,20.71f}:V{62.21f,-55.39f,37.31f};
            lock({Q{s*60,48,47,4},Q{s*69,25,34,11.04f},Q{s*74,4,20+back*.55f,9.42f},
                  Q{s*73.28f,-16,15+back,6.32f},Q{s*67.32f,-36,17+back,4.58f},
                  four(bend+shift*.61f,2.59f),
                  four(mix(bend,tip,.55f)+V{-s*1.19f,0,1.24f}+shift*.854f,1.611f),four(tip+shift,.033f)},.62f,16,45,normal,.842f);
            lock({Q{s*68,42,43,3},Q{s*74,14,24+back*.46f,7.22f},
                  Q{s*76,-11,11+back*.69f,5.24f},Q{s*71,-32,13+back*.746f,3.52f},
                  four(bend+V{s*1.84f,-2,-2.61f}+shift*.72f,1.629f),
                  four(mix(bend,tip,.64f)+V{.614f*s,0,-2.34f}+shift*.883f,.76f),four(tip+V{s*.68f,1,-3.12f}+shift,.039f)},.61f,11,39,normal,1.186f);
            lock({Q{s*59,44,59,1.27f},Q{s*68,19,39,4.76f},
                  Q{s*70,-3,24+back*.63f,3.73f},Q{s*69,-23,21+back*.83f,2.51f},
                  four(bend+V{-s*1,3,3.46f}+shift*.54f,1.16f),
                  four(tip+V{-s*2.08f,4.77f,1.41f}+shift,.039f)},.564f,9,41,normal,.951f);
        }
    }
    void wisps(){
        V drift=ends*.32f;
        combType=PART;
        lock({Q{29,93,57,2},Q{28,81,78,5.93f},Q{17,59,91,7.21f},
              Q{4,47,90,5.14f},Q{-6,36.21f,90,3.91f},Q{-13.92f,29.63f,87,1.91f},
              four(V{-21.1f,25.47f,82}+drift,.032f)},.437f,9,32,Z,1.34f);
        lock({Q{21,93,63,1.23f},Q{10,77,86,7.79f},Q{-6,55,89,6.78f},
              Q{-28,41,82,4.27f},four(V{-44,31,68}+drift,.046f)},.469f,9,31,Z,.89f);
        lock({Q{29,82,69,1.3f},Q{45,73,76,3.7f},Q{59,45,65,2.36f},
              four(V{66,26,59}+drift,.046f)},.584f,7,25,Z,.962f);
        Dice loose{8141};
        for(int j=0;j<18;j++){
            float q=loose.sym(),x=loose.sym();
            float w=loose.range(.071f,.218f);
            g.curve({Q{14+10*x,91+q*4,64,w*.3f},Q{11+9*x,73+q*7,87,w},
                     Q{-7+x*11,51+q*4,91+q*3,w*.79f},
                     four(V{-31+10*x,29+5*q,82+q*3}+drift,.024f)},pigment(loose.range(.85f,1.45f)),26,4);
        }
        for(float s:{-1.f,1.f}){
            V normal=unit(s*X+.422f*Z);
            V fly=ends*1.16f;
            combType=TIP;
            float b=s<0?0:13.4f;
            for(int i=0;i<13;i++){
                float dx=loose.range(-3.2f,3.31f),dz=loose.range(-4.1f,5.03f);
                float radius=loose.range(.067f,.277f);
                V tip=V{s*(64+dx),loose.range(-79,-67),19.92f+.89f*dz+b*1.36f}+fly;
                g.curve({Q{s*70,20,30+b*.53f,radius*.5f},Q{s*(75+dx),-4,18+b+dz,radius},
                     Q{s*(70+dx),-26,16.4f+b+dz,radius*.82f},
                     four(V{s*(61+dx),-51,22+b+dz}+fly*.58f,radius*.51f),
                     four(tip,.013f)},pigment(loose.range(.75f,1.394f)),29,4,normal);
            }
            // Two fine tips leave the comb with different curvatures.
            // Offset the acceleration slightly on the longer one.
            lock({Q{s*68,18,22,2.18f},Q{s*69,3,16,3.29f},
                Q{s*69,-21,20+b,2.16f},Q{s*65,-38,21+b,1.83f},
                four(V{s*60,-58,23+b}+fly*.62f,1.273f),
                four(V{s*61,-71,22+b}+fly*.88f,.731f),
                four(V{s*63,-80,20+b}+fly,.036f)},.53f,5,33,normal,.76f);
            lock({Q{s*47,-19,-30,1.7f},Q{s*55,-35,-24,2.12f},
                Q{s*56,-50,-45,1.29f},
                four(V{s*61,-67,-58}+fly*.61f,.65f),
                four(V{s*58,-82,-52}+fly*.92f,.06f)},.592f,6,31,normal,.793f);
            // Fine arcs straying from the nape, clear of the cheek.
            for(int i=0;i<17;i++){
                float z=loose.range(-49,-32),r=loose.range(.061f,.176f);
                float k=loose.range(0,1);
                V from={s*(51.4f+6.3f*k),-27,z};
                V a={s*(50.4f+7*k),-49,z-5};
                V c=V{s*(52.6f+7*k),-67,z-12.7f*k}+fly*.562f;
                V toe=V{s*(49+4*k),-76-14*k,z-1}+fly;
                g.curve({four(from,r*.7f),four(a,r),four(c,r*.56f),four(toe,.024f)},
                        pigment(loose.range(.64f,1.29f)),26,4,normal);
            }
        }
    }
    // Short hairs under the partings follow the occipital curve,
    // then leave it almost tangent to the neck. Fade their tips into
    // the skin at different heights. A separate seed keeps the comb
    // unchanged even when the number of fine hairs changes.
    void gather(){
        // The side of the updo is a stack of overlapping scallops
        // behind the lobe, with the lowest sweep folded into the nape.
        for(float s:{-1.f,1.f}){
            V out=unit(X*s-Z*.6f);
            V back=unit(X*s*.62f-Z);
            auto finish=[&](V p,float r){return four(p+top*.82f,r);};
            lock({Q{s*46,-23,-11,.671f},Q{s*59,-33,-26,6.8f},Q{s*61,-37,-41,9.76f},
                  Q{s*56,-35,-62,12.38f},Q{s*47,-19,-85,11.77f},Q{s*34,1,-98,11.38f},
                  Q{s*18,41,-101,9.41f},finish(V{s*3,84,-79},.18f)},.676f,11,38,out,.89f);
            lock({Q{s*53,-4,-19,1.36f},Q{s*66,-19,-33,9.34f},Q{s*69,-23,-50,13.84f},
                  Q{s*65,-18,-73,14.87f},Q{s*53,5,-89,12.6f},Q{s*38,32,-97,9.72f},
                  finish(V{s*16,83,-94},.06f)},.611f,12,42,out,1.04f);
            lock({Q{s*39,-26,-30,.28f},Q{s*48,-41,-46,6.23f},Q{s*47,-40,-61,9.61f},
                  Q{s*39,-34,-79,11.17f},Q{s*31,-17,-94,12.33f},
                  Q{s*14,14,-99,7.77f},Q{0,62,-91,.18f}},.71f,9,36,back,.83f);
            lock({Q{s*68,18,-11,2},Q{s*76,8,-44,8.3f},Q{s*74,14,-67,11.86f},
                  Q{s*62,31,-89,13.08f},Q{s*46,58,-97,10.67f},
                  finish(V{s*18,94,-71},.12f)},.63f,9,42,out,.76f);
            for(int i=0;i<4;i++){
                float k=i*16.72f;
                lock({Q{s*66,-24+k,-25,.06f},Q{s*75,-17+k,-51,4.89f},
                    Q{s*(69-i*2),-6+k,-73,5.61f},Q{s*(55-i*2),13+k,-94,4.96f},
                    finish(V{s*32,51+k*.59f,-98},2.14f),
                    finish(V{s*7,98,-81},.021f)},.437f,6,28,out,1.13f-.084f*i);
            }
        }
    }
    // Tuck the braid directly behind the pinna, where the short hairs
    // are lifted away from the neck. The outside locks join the comb
    // at the spiral above the ear, leaving a crescent of dark roots.
    void foldBack(){
        for(float s:{-1.f,1.f}){
            V normal=unit(X*s-Z*.436f);
            lock({Q{s*51,-9,-7,1.32f},Q{s*63,-24,-15,10.78f},
                  Q{s*63,-37,-25,12.23f},Q{s*56,-44,-40,13.26f},
                  Q{s*46,-43,-58,12.31f},Q{s*33,-27,-84,11.19f},
                  Q{s*21,5,-96,8.98f},Q{s*19,43,-91,1.39f}},
                  .736f,12,43,normal,.74f);
            lock({Q{s*55,-23,-5,1.83f},Q{s*62,-37,-20,7.93f},
                  Q{s*56,-46,-39,7.31f},Q{s*43,-49,-54,6.72f},
                  Q{s*29,-41,-75,6.11f},Q{s*15,-22,-93,5.78f},Q{0,8,-94,.062f}},
                  .616f,9,31,normal,.94f);
            for(int i=0;i<4;i++){
                float t=i*17.63f,side=s<0?0:5.11f;
                V foot={s*71,-14+t,-19};
                V lip={s*(77.14f+.7f*i),-15+t,-42};
                V roll={s*(73.88f-.92f*i),-10+t,-65};
                V behind={s*(63.23f-1.13f*i),5+t,-87};
                V cap={s*(50.2f-2.89f*i),30+t*.93f,-99};
                V tie=V{s*24,76+side,-92}+top*.56f;
                lock({four(foot,1.28f),four(lip,5.46f),four(roll,6.93f),
                     four(behind,5.36f),four(cap,3.87f),four(tie,2.17f),
                     four(tie-X*s*25+Y*12,.11f)},.64f,7,39,normal,.86f+.124f*i);
                lock({four(foot+Y*4,.071f),four(lip+normal*4+Y*4,1.92f),
                     four(roll+normal*3+Y*5,2.66f),four(behind+normal*4+Y*4,1.53f),
                     four(cap+Y*4,.083f)},.48f,4,29,normal,1.23f);
            }
        }
        // The last few inches of the tie hang loose. In three-quarter
        // view they curl back towards the nape, clear of the cheek.
        V loose=top*.777f+ends*.63f;
        V root=V{-49,109,-74}+top*.92f;
        auto fly=[&](V p,float r,float t){
            float bias=.44f+.56f*ss(96,59,p.y);
            float bend=ss(83,38,p.y)*ss(-87,-111,p.x)*.253f;
            p.x+=bend*(8.39f+6.41f*t);
            p.z+=8.64f*bend;
            p.y+=bend*8.71f;
            p.z+=13.3f*bias;
            p.x+=1.72f*bias;
            return four(p+t*ends*1.21f+loose,(.786f-.221f*ss(0,.588f,t))*r);
        };
        lock({four(root,1.36f),fly(V{-73,81,-79},3.43f,0),
            fly(V{-87,58,-74},3.01f,.21f),fly(V{-88,35,-71},1.67f,.407f),
            fly(V{-96,18,-68},1.03f,.56f),fly(V{-106,1,-64},.714f,.71f),
            fly(V{-108,-15,-60},.47f,.833f),fly(V{-102,-32,-61},.021f,1)},.57f,6,45,-X,.72f);
        lock({four(root,1.74f),fly(V{-86,86,-87},4.16f,0),
            fly(V{-91,66,-86},2.97f,.35f),fly(V{-96,53,-91},1.71f,.63f),
            fly(V{-104,44,-91},.853f,.791f),fly(V{-113,39,-92},.43f,.909f),
            fly(V{-121,39,-93},.011f,1)},.71f,6,36,-X,.79f);
        lock({four(root,1.63f),fly(V{-79,82,-88},3.13f,.1f),
            fly(V{-94,77,-85},2.38f,.43f),fly(V{-107,79,-91},1.351f,.61f),
            fly(V{-114,85,-89},.64f,.78f),fly(V{-113,96,-83},.019f,.96f)},.609f,5,32,-X,1.24f);
        lock({four(root,2.33f),fly(V{-81,92,-74},3.73f,.1f),
            fly(V{-93,72,-79},2.33f,.43f),fly(V{-89,54,-72},1.61f,.61f),
            fly(V{-97,33,-71},1.11f,.81f),fly(V{-109,31,-62},.021f,.97f)},.479f,6,29,-X,1.06f);
    }
    // Two narrow pins slide between the gathered sections above
    // June's left ear. One end of each returns under the hair.
    void pins(){
        Paint wire(0x6d5238,BRASS,.5f);
        V move=top*.083f+ends*.044f;
        for(float sign:{-1.f,1.f}){
            auto pin=[&](float x,float y,float z,float r,float shift){
                return four(V{x+1.04f,y+sign*shift*.827f,z}+move,r*.746f);
            };
            g.curve({pin(-64,82,-16,.27f,4.16f),
                     pin(-76,81,-18,.411f,4.62f),
                     pin(-80,80,-18,.49f,4.61f),
                     pin(-85,80,-18,.53f,4.46f),
                     pin(-88.f,81,-12,.502f,3.87f),
                     pin(-85.78f,82,-3,.487f,3.17f),
                     pin(-82.07f,81,5,.47f,2.79f),
                     pin(-75,81,13,.38f,2.56f),
                     pin(-64,81,19,.22f,2.19f)},wire,47,9,unit(-X+Z*.27f),.79f);
        }
    }
    void underComb(){
        // The narrow turn from the part to the top of the ear lies under
        // both the fringe and the pulled-back sections. Keeping a separate
        // layer here leaves room for moving locks to separate in profile.
        for(float s:{-1.f,1.f}){
            V side=unit(s*X+.45f*Z);
            V normal=unit(s*X-.57f*Z);
            auto tie=[&](V p,float w){return four(p+top*.74f,w);};
            lock({Q{19,84,44,3},Q{s*31,86,53,13.76f},Q{s*49,68,56,18.28f},
                  Q{s*63,49,42,18.94f},Q{s*68,28,26,14.77f},
                  Q{s*69,13,12,13.17f},Q{s*67,9,0,10.83f},
                  Q{s*62,17,-33,6.47f},Q{s*61,32,-52,.23f}},.593f,9,41,side,.69f);
            lock({Q{s*49,19,18,.11f},Q{s*65,17,2,7.92f},Q{s*74,13,-21,11.19f},
                  Q{s*74,6,-34,14.36f},Q{s*69,-1,-48,14.53f},
                  Q{s*58,-8,-59,15.17f},Q{s*43,5,-71,12.27f},
                  Q{s*41,21,-81,5.27f},Q{s*31,51,-93,.18f}},.733f,11,42,normal,.79f);
            lock({Q{s*51,-1,-5,.87f},Q{s*66,-9,-24,12.43f},
                  Q{s*69,-9,-34,13.84f},Q{s*72,-6,-42,14.51f},
                  Q{s*66,4,-62,15.37f},Q{s*54,27,-74,14.94f},
                  Q{s*37,61,-81,13.72f},tie(V{s*9,91,-75},.24f)},.7f,11,38,normal,.736f);
            // Small section starting under the part. At the point
            // where the fringe lifts off the skull it turns rearward
            // and weaves into the first rib of the tied hair.
            lock({Q{s*14,81,30,1.36f},Q{s*35,88,39,13.62f},
                  Q{s*46,79,39,14.92f},Q{s*63,68,27,16.87f},
                  Q{s*69,59,17,15.35f},Q{s*71,53,-1,11.83f},
                  Q{s*72,51,-33,11.48f},Q{s*61,67,-53,7.31f},
                  tie(V{s*23,95,-71},.076f)},.644f,12,44,unit(X*s+Y*.65f+Z*.32f),.787f);
            lock({Q{s*15,80,33,2.12f},Q{s*36,91,30,7.89f},
                  Q{s*54,77,17,11.38f},Q{s*67,62,10,9.41f},
                  Q{s*71,50,-9,7.43f},Q{s*68,59,-35,5.61f},
                  Q{s*57,76,-45,.13f}},.611f,9,37,unit(X*s+Y*.47f),1.11f);
            lock({Q{s*54,-1,-7,.12f},Q{s*67,-16,-17,9.78f},
                  Q{s*70,-22,-26,12.84f},Q{s*67,-21,-43,14.28f},
                  Q{s*61,-12,-56,11.56f},Q{s*52,6,-68,.1f}},.637f,9,34,normal,.81f);
            // Short return right below the lobe, curving under the nape.
            lock({Q{s*53,-19,4,.86f},Q{s*61,-30,-16,6.32f},
                  Q{s*62,-39,-23,10.1f},Q{s*59,-44,-34,7.28f},
                  Q{s*53,-46,-55,6.87f},Q{s*44,-35,-72,7.93f},
                  Q{s*28,-21,-85,.18f}},.691f,10,37,normal,.937f);
            // A small raised fold continuing the sideburn around the ear.
            lock({Q{s*64,41,27,1.26f},Q{s*74,28,16,7.53f},
                  Q{s*79,21,-2,7.28f},Q{s*82,21,-21,9.82f},
                  Q{s*78,25,-47,7.61f},Q{s*63,46,-68,4.49f},
                  tie(V{s*29,83,-79},.063f)},.54f,10,41,unit(s*X-Z*.2f),1.163f);
        }
    }
    // Raised ridges split into finer swept arcs over the temple.
    // Their long sections come together again at the base of the tie.
    void templeRidges(){
        for(float s:{-1.f,1.f}){
            V n=unit(X*s-Z*.32f);
            V high=unit(X*s+Y*.39f-Z*.22f);
            auto fold=[&](V p,float r){return four(p+top*.817f,r);};
            lock({Q{s*66,39,17,.34f},Q{s*78,40,9,3.94f},
                  Q{s*85,48,-12,5.78f},Q{s*81,62,-34,5.23f},
                  Q{s*65,82,-53,3.72f},fold(V{s*43,98,-62},2.87f),
                  fold(V{s*24,103,-65},.106f)},.648f,8,36,high,1.16f);
            lock({Q{s*58,43,46,.23f},Q{s*77,48,24,3.71f},
                  Q{s*82,54,1,4.82f},Q{s*81,61,-22,4.9f},
                  Q{s*76,70,-38,3.76f},Q{s*63,86,-46,2.72f},
                  fold(V{s*28,104,-55},.061f)},.667f,8,38,high,1.24f);
            lock({Q{s*64,31,13,.61f},Q{s*79,31,8,6.37f},
                  Q{s*86,34,-13,7.16f},Q{s*84,41,-41,6.77f},
                  Q{s*71,59,-62,5.31f},fold(V{s*53,80,-71},2.91f),
                  fold(V{s*16,95,-73},.072f)},.633f,8,39,n,.814f);
            lock({Q{s*59,20,12,.16f},Q{s*76,25,1,2.75f},
                  Q{s*85,23,-24,4.71f},Q{s*82,31,-52,4.56f},
                  Q{s*68,45,-71,3.78f},Q{s*54,66,-79,2.38f},
                  fold(V{s*36,82,-82},.091f)},.672f,7,36,n,1.115f);
            // A couple of lighter, finer strands across the channels,
            // including the soft loop visible just below the bun.
            lock({Q{s*74,39,7,.27f},Q{s*87,49,-17,1.61f},
                  Q{s*81,65,-38,2.99f},Q{s*67,87,-49,2.52f},
                  fold(V{s*48,95,-56},.074f)},.491f,6,36,n,1.24f);
            lock({Q{s*73,31,5,.023f},Q{s*87,42,-16,1.09f},
                  Q{s*88,55,-39,1.37f},Q{s*76,73,-51,1.48f},
                  Q{s*61,79,-59,.16f}},.643f,5,33,n,1.63f);
        }
        V drift=top*.74f+ends*.27f;
        lock({Q{-61,71,-42,.29f},Q{-72,66,-54,1.12f},
              four(V{-80,71,-66}+drift,1.72f),
              four(V{-80,78,-78}+drift,1.37f),
              four(V{-73,83,-81}+drift,.37f),four(V{-68,82,-75}+drift,.026f)},
              .72f,7,34,-X,1.18f);
    }
    void templePart(){
        V drift=ends*.193f;
        lock({Q{18,84,61,3.1f},Q{0,78,85,9.32f},Q{-16,59,90,10.71f},
              Q{-29,41,84,9.77f},Q{-43,30.91f,70,5.612f},
              four(V{-56,24,61}+drift,.063f)},.634f,14,44,Z,1.13f);
        lock({Q{28,90,55,1.78f},Q{21,89,78,4.89f},Q{7,72,91,6.92f},
              Q{-7,54,94,7.64f},Q{-24,41,86,5.87f},
              four(V{-48,31,70}+drift,.062f)},.593f,12,43,Z,1.11f);
        combType=PART;
        lock({Q{26,89,51,1.71f},Q{26,86,81,4.92f},Q{16,61,92,5.23f},
              Q{5.17f,47,91,4.67f},Q{-5.71f,35.6f,90,3.24f},Q{-14.41f,30,88,1.94f},
              four(V{-20.87f,24.72f,82.6f}+drift,.061f)},.611f,9,39,Z,1.47f);
        combType=BANGS;
        lock({Q{16,96,54,2.81f},Q{-15,88,80,8.74f},Q{-34,69,84,8.67f},
              Q{-58,39,70,6.48f},Q{-73,21,43,2.99f},
              four(V{-77,5,24}+drift,.107f)},.542f,13,42,unit(-X+Z),1.17f);
        lock({Q{8,92,56,2.21f},Q{-17,86,81,4.17f},Q{-36,66,82,6.21f},
              Q{-53,44,72,4.77f},Q{-73,25,49,3.81f},
              four(V{-80,15,31}+drift,.084f)},.52f,11,42,Z,.72f);
        combType=PART;
        lock({Q{24,80,65,2.41f},Q{42,80,78,9.36f},Q{57,55,71,9.46f},
              Q{69,30,57,5.73f},Q{73,8,31,2.84f},
              four(V{71,-17,27}+drift,.049f)},.753f,11,39,unit(X+Z),1.12f);
    }
    void looseTurns(){
        // A few curved sections leave the comb at the temple and fold
        // back over their neighbours. Lag increases towards the tips.
        V l=unit(-X+Z*.41f);
        lock({Q{-6,92,49,1.5f},Q{-40,83,58,6.17f},Q{-62,65,55,8.45f},
              Q{-74,38,39,6.26f},Q{-76,11,25,4.14f},Q{-72,-9,18,.09f}},
              .62f,10,41,l,1.08f);
        lock({Q{-20,63,79,.45f},Q{-46,44,75,2.26f},Q{-66,32,58,2.13f},
              Q{-76,18,42,1.63f},Q{-79,3,26,1.21f},
              four(V{-76,-12,18}+ends*.08f,.015f)},.67f,6,39,l,1.21f);
        lock({Q{-50,54,60,1},Q{-67,29,51,4.14f},Q{-73,8,32,4.71f},
              Q{-73,-12,21,3.52f},Q{-69,-33,19,2.43f},
              four(V{-64,-52,19}+ends*.54f,1.84f),
              four(V{-64,-67,19}+ends*.88f,1.08f),
              four(V{-65,-78,19}+ends*1.06f,.029f)},.51f,8,42,l,.801f);
        // A narrow broken S behind each ear. The extra split at the
        // end stays clear of the neck as the head changes direction.
        Dice stray{493821};
        for(float s:{-1.f,1.f}){
            V behind=unit(s*X-Z*.51f);
            lock({Q{s*47,5,-26,.28f},Q{s*53,-23,-25,3.2f},
                Q{s*52,-43,-32,1.54f},four(V{s*57,-58,-47}+ends*.38f,.66f),
                four(V{s*59,-72,-53}+ends*.73f,.386f),
                four(V{s*56,-85,-48}+ends*.986f,.032f)},.49f,6,34,behind,.85f);
            for(int i=0;i<17;i++){
                float a=stray.sym(),k=stray.sym(),w=stray.range(.079f,.227f);
                V middle=V{s*(58+k*6),-65+7*a,-51-a*7}+ends*.52f;
                V toe=V{s*(51+6*k),-84-5*a,-44+7*k}+ends*.95f;
                g.curve({Q{s*61,-20,-22,w*.45f},Q{s*(48+4*k),-47,-23+6*a,w},
                    four(middle,w*.72f),four(mix(middle,toe,.6f)-Z*(3+k*6),w*.45f),
                    four(toe,.014f)},pigment(stray.range(.83f,1.34f)),29,4,behind);
            }
        }
        // Loose ends at the base of the tie loop back toward the
        // crown. Occasional flyaways catch the cool rim light.
        for(int i=0;i<19;i++){
            float t=stray.sym(),y=stray.sym();
            float width=stray.range(.091f,.261f);
            V a=V{-54+7*t,96+13*y,-62}+top*.84f;
            V b=V{-91+9*t,92+11*y,-87-8*t}+top+ends*.41f;
            V c=V{-97+12*t,71+10*y,-83+11*t}+top+ends*.83f;
            V d=V{-101+14*t,55+27*y,-85+11*t}+top+ends*1.03f;
            g.curve({four(a,.13f),four(mix(a,b,.46f)-Y*11,width),four(b,width*.789f),
                four(c,width*.47f),four(d,.018f)},pigment(stray.range(.71f,1.36f)),31,4,Y);
        }
    }
    void nape(){
        Dice fine{uint32_t(h.man?197866:823412)};
        int count=h.man?792:618;
        for(int i=0;i<count;i++){
            float a=1.857f+(tau-3.714f)*((i+fine())/count);
            auto wrap=[](float u){return remainderf(u,tau);};
            float q=wrap(a);
            float visibility=ss(1.842f,2.32f,fabsf(q));
            float slope=.116f*sinf(a*3+.22f)+.071f*sinf(a*13);
            float drift=.027f*fine.sym()+.018f*sinf(a*21);
            float edge=.457f+.543f*fine();
            float reach=visibility*(fine.range(-1.49f,6.92f)+(i%13==1?3.79f:0));
            float angle=a+drift;
            float y=line(wrap(angle));
            float x=h.width(y)*sinf(angle);
            V skin={x,y,h.contour(x,y,cosf(angle))};
            V radial=axis(skin);
            float offset=fine.range(-1.08f,2.17f);
            float wave=fine.range(-1.89f,2.46f);
            V across=unit(cross(Y,radial),X);
            V tip=skin-Y*reach+radial*offset+across*(wave+visibility*slope*43);
            V p0=dome(wrap(a-slope),.15f,edge*.62f);
            V p1=dome(wrap(a-.615f*slope),.094f,2.41f+offset*.54f);
            V p2=dome(wrap(a-.19f*slope),.051f,1.97f+offset*.47f);
            V p3=skin+radial*(1.13f+offset*.89f)+across*(.33f*visibility*slope*43);
            std::array<V,5> knots{p0,p1,p2,p3,tip};
            float size=fine.range(.056f,.188f)*(h.man?1.f:.86f);
            auto shade=pigment(fine.range(.76f,1.61f));
            if(i%5==2){
                g.tube(9,6,[&](float t){
                    V p=spline(knots,t);
                    return four(p-radial*(.94f+.83f*t),.014f+ss(.87f,.53f,t)*(.842f+.215f*wave));
                },pigment(.772f+.36f*edge),across,.68f);
            }
            g.tube(9,3,[&](float t){
                V p=spline(knots,t);
                float taper=ss(.04f,.32f,t)*ss(1,.63f,t);
                return four(p+ends*(.048f*t*t),.008f+taper*size);
            },shade,across,.82f);
        }
    }
    // Felix's barber: under the waves the hair is clipped shorter and shorter, down to a soft edge on the neck.
    void clipped(){
        const float hem=-62.f,top=-20.f,side=1.93f; // the edge on the neck, where the waves cover it, and how far round it goes
        auto edge=[&](float a){float q=(a-pi)/(pi-side);return hem+26*powf(fabsf(q),3.2f)+1.1f*sinf(a*17)+.7f*sinf(a*41);};
        auto skin=[&](float a,float y,float up){V p={h.width(y)*sinf(a),y,h.contour(h.width(y)*sinf(a),y,cosf(a))};return p+axis(p)*up;};
        const V dark=base*.62f;
        g.patch(70,14,[&](float u,float t){
            float a=mix(side,tau-side,u),y=mix(edge(a)+2.6f,top+18,t); // it goes on up under the waves, so no skin shows between them
            return Vertex(skin(a,y,.2f+3.4f*ss(0,.35f,t)),Paint(dark,MATTE,.9f),Q{a*90,y,0,0});
        });
        Dice cut{70391};
        for(int i=0;i<2600;i++){
            float a=cut.range(side,tau-side),t=powf(cut(),1.25f),y=mix(edge(a)+1.5f,top,t);
            float length=mix(3.6f,13.f,ss(0,.7f,t))*cut.range(.72f,1.2f),lean=.16f*sinf(a*7+.8f)+.10f*cut.sym();
            V o=skin(a,y,.1f+2.8f*ss(0,.35f,t)),n=axis(o),across=unit(cross(Y,n),X),down=unit(-Y+across*lean+n*(.10f+.10f*cut()));
            V hang=down-n*std::max(0.f,dot(down,n)-.16f);
            float w=cut.range(.42f,.86f)*mix(.62f,1.f,t);
            g.tube(5,3,[&](float u){return four(o+n*(.5f*sinf(pi*u))+hang*(length*u),w*(1-.86f*u*u));},pigment(cut.range(.62f,1.28f)),across,.8f);
        }
    }
    void waves(){
        // Sweep from the crown down to the nape in continuous arcs.
        // Set height independently of the temple line or curls crossing
        // the ear will get a kink. Both banks share a whorl at the back.
        auto scalp=[&](float a,float y,float lift){
            float angle=remainderf(a,tau);
            float b=asinf(std::clamp((y-6)/109.41f,-.99f,.99f));
            float shingle=ss(-.13f,-.76f,cosf(a))*ss(47,-48,y);
            V p={84.6f*cosf(b)*sinf(angle)*(1-.043f*shingle),y,-9+99.13f*cosf(b)*cosf(angle)+16.91f*shingle};
            float u=ss(line(angle)+.3f,line(angle)+25,y);
            float yy=std::clamp(y,-87.f,101.f);
            float x=h.width(yy)*sinf(angle);
            V root={x,yy,h.contour(x,yy,cosf(angle))};
            return mix(root,p,u)+axis(p)*lift;
        };
        for(int row=0;row<3;row++){
            int count=row==0?38:row==1?36:27;
            for(int i=0;i<count;i++){
                float a=mix(1.44f,tau-1.44f,(i+rng())/count);
                float b=remainderf(a,tau);
                float hairline=line(b);
                float low=std::max(-63.f,hairline)+rng.range(-.94f,5.6f);
                float high=110.4f;
                float bottom=row==0?low:row==1?mix(low,high,rng.range(.165f,.36f)):
                             mix(low,high,rng.range(.44f,.68f));
                float top=row==0?mix(low,high,rng.range(.56f,.675f)):
                             row==1?mix(low,high,rng.range(.77f,.94f)):high+rng.range(-4,4);
                float side=ss(1.414f,1.976f,fabsf(b));
                float start=a+(-.156f-.346f*sinf(a)+.043f*sinf(5*a))*(.53f+.47f*side);
                float size=rng.range(5.76f,9.93f)+row;
                float height=rng.range(1.76f,4.81f)+1.73f*row;
                float ripple=rng.range(.067f,.172f)*(1-.51f*ss(1.17f,.89f,fabsf(b)));
                float wave=4.42f*a+.84f*row+rng.range(-.34f,.34f);
                float phase=rng.range(.025f,.116f);
                vector<Q> keys;
                for(int k=0;k<8;k++){
                    float t=k/7.f;
                    float angle=mix(start,a,t)+ripple*sinf(t*6.41f+wave)+phase*sinf(4.82f*t+.46f);
                    float y=mix(top,bottom,t)+3.1f*sinf(5*t+wave);
                    float radius=(.42f+size*powf(sat(sinf(t*pi)),.462f))*(1-.314f*ss(.67f,1,t));
                    float rise=height*sinf(t*pi)+1.92f*sinf(t*5.98f+wave)-3.6f*sq(2*t-1);
                    float temple=ss(1.84f,1.15f,fabsf(remainderf(angle,tau)))*ss(68,9,y);
                    radius*=1-.47f*temple;
                    // A cowlick over the occiput turns into several
                    // shorter arcs below the ridge. Keep the outer
                    // surface clear of the short close-cut layer.
                    float rear=ss(1.82f,2.64f,fabsf(remainderf(angle,tau)));
                    rise+=rear*(2.96f+.349f*row)*sinf(t*pi)-3.96f*temple;
                    V p=scalp(angle,y,rise);
                    keys.push_back(four(p,radius));
                }
                lock(keys,.491f,4,23,axis(keys[4].xyz),row==2?1.03f:.83f);
            }
        }
        for(int i=0;i<9;i++){
            float x=i/8.f,z=44-91*x;
            float y=108-18*sq((x-.48f)*2)+rng.range(-3,4),k=rng.range(12,17);
            float shift=rng.range(-13,12);
            lock({Q{49,y-37,z,2},Q{32+shift,y-9,z+5,k},Q{7+shift,y+5,z-5,k+2},
                  Q{-27,y,z-14,k},Q{-53,y-21,z-19,12},Q{-61,y-47,z-24,.06f}},
                  .69f,8,28,Y);
        }
        combType=CREST;
        forelock();
        quiff();
        combType=PLAIN;
        taper();rolledBrow();
    }
    void forelock(){
        // Two heavier waves lift from the part and roll over the crown.
        // The crest leans across the forehead, towards Felix's left.
        V lift=top*.68f+ends*.13f;
        V front=unit(Y+Z*.81f),left=unit(Z-X),right=unit(Z+X);
        lock({Q{-34,69,55,3.27f},Q{-39,81,74,13.21f},Q{-34,101,71,17},
              Q{-18,115,51,20},Q{10,118,31,20},Q{37,111,13,18},
              Q{61,91,-1,12},Q{72,74,-26,.152f}},.78f,16,44,front,.99f);
        lock({Q{-19,67,54,3.28f},Q{-23,78,74,13.34f},Q{-21,100,74,17.46f},
              Q{-4,115,64,20.36f},Q{21,121,40,21.64f},Q{49,110,18,14},
              Q{72,88,-3,8},Q{78,77,-22,.072f}},.77f,21,45,front,1.159f);
        lock({Q{-8,68,55,3.27f},Q{-10,77,70,12.4f},Q{-3,97,69,15.17f},
              Q{14,112,65,18.16f},Q{37,115,50,21},Q{65,105,17,14},
              Q{77,85,-8,8},Q{81,74,-29,.07f}},.768f,20,44,front,.91f);
        lock({Q{-35,68,61,3},Q{-47,84,69,10},Q{-47,102,51,12},
              Q{-34,115,32,10},Q{-7,124,19,9},four(V{24,124,0}+lift,.091f)},.814f,12,34,front,1.07f);
        lock({Q{-22,68,68,3},Q{-35,84,79,7},Q{-29,107,72,8.21f},
              Q{-18,119,59,6.78f},Q{5,127,38,4.41f},four(V{24,129,28}+lift,.076f)},.613f,10,36,front,1.12f);
        // Counter-sweep to the shorter temple.
        lock({Q{-35,67,57,5},Q{-52,78,58,16},Q{-69,76,46,16.77f},
              Q{-80,62,28,14},Q{-83,46,11,11},Q{-82,31,-6,.08f}},.81f,15,34,left,1.18f);
        lock({Q{-37,68,59,2},Q{-56,77,61,9},Q{-73,70,52,12.6f},
              Q{-81,51,35,9.87f},Q{-85,42,22,5.17f},four(V{-93,43,5}+lift,.046f)},.661f,15,36,left,.861f);
        lock({Q{-45,60,45,3},Q{-59,68,53,11},Q{-73,54,43,13},Q{-76,37,26,8},
              Q{-81,29,17,.094f}},.676f,12,31,left,.84f);
        lock({Q{-39,69,58,1.39f},Q{-56,74,68,4.24f},Q{-73,62,53,5.37f},
              Q{-77,47,44,2.73f},four(V{-87,38,23}+lift,.08f)},.63f,10,31,left,1.17f);
        lock({Q{-41,71,54,2.17f},Q{-52,88,60,6.73f},Q{-73,91,51,5.93f},
              Q{-87,83,31,2.8f},four(V{-94,68,21}+lift,.068f)},.619f,8,29,unit(Y-X),1.26f);
        // An overhanging hook, then the much finer point which misses it.
        V bent=top*.57f+ends*.59f;
        lock({Q{12,71,54,2},Q{20,83,74,14},Q{44,94,64,19},
              Q{64,83,43,20},Q{73,71,31,14},Q{83,62,10,.12f}},.784f,16,39,right,.91f);
        lock({Q{26,76,61,3},Q{43,91,67,14},Q{62,89,54,15},Q{75,74,47,12.6f},
              Q{84,64,39,8.2f},Q{93,61,24,3.26f},four(V{95,65,14}+bent,.062f)},.68f,13,37,right,1.09f);
    }
    void quiff(){
        V up=top*.81f;
        V crest=unit(Y+Z);
        // Broad arcs catch light from the window as the head dips.
        lock({Q{-5,83,67,8},Q{11,105,73,11.7f},Q{35,114,62,15},Q{56,105,51,12},
             Q{71,104,31,8},four(V{77,111,13}+up,.122f)},.78f,14,43,crest,1.14f);
        lock({Q{11,77,68,3},Q{27,101,71,13.8f},Q{50,110,62,17.54f},
              Q{71,99,43,16},Q{73,92,19,8},Q{87,83,1,.066f}},.67f,13,41,crest,.763f);
        lock({Q{6,88,78,4},Q{23,104,78,6},Q{44,111,69,8},
             Q{65,106,44,7},Q{79,101,29,3.83f},four(V{86,111,6}+up,.046f)},.69f,12,35,Y,1.218f);
        lock({Q{-14,74,62,2},Q{-20,94,83,6.84f},Q{-4,115,82,8.43f},
              Q{18,125,57,7},Q{39,122,39,6.61f},four(V{58,120,20}+up,.09f)},.626f,12,38,crest);
        lock({Q{-56,85,30,4},Q{-34,109,28,10},Q{-12,121,21,11},
              Q{14,128,2,6},four(V{35,122,-21}+up,.064f)},.74f,11,35,Y,1.038f);
        lock({Q{-43,102,21,4},Q{-14,122,12,7},Q{7,129,0,7.86f},
              four(V{30,126,-15}+up,.03f)},.63f,7,29,Y,.873f);
        lock({Q{18,112,14,4},Q{42,120,-2,10},Q{61,113,-13,9},
             Q{72,104,-27,6},four(V{78,102,-39}+up,.041f)},.73f,9,35,Y,1.123f);
        lock({Q{-12,109,12,4},Q{16,120,-24,13},Q{31,114,-46,12},
              Q{48,102,-63,7},four(V{63,98,-86}+up,.083f)},.629f,11,37,Y);
        for(int i=0;i<19;i++){
            float x=rng.range(-45,43),y=113-8.41f*sq(x/55);
            float z=rng.range(-41,40),d=rng.range(-8,12);
            float r=rng.range(.77f,2.42f);
            lock({Q{x-16,y-27,z,1},Q{x-17,y-5,z+9,r*1.37f},
                  Q{x-2,y+3,z+5,r},Q{x+12,y+4+d,z-2,r*.43f},
                  four(V{x+22,y+6+d,z-7}+up,.05f)},.561f,4,23,Y,.968f);
        }
    }
    void rolledBrow(){
        // The foremost loop breaks the silhouette above his right brow.
        // Near the part the root doubles back under its own wave, leaving
        // a dark space just behind the lifted end.
        V floatUp=top*.772f+ends*.19f;
        V hook=ends*.71f+top*.463f;
        lock({Q{-4,70,56,3.22f},Q{-4,75,70,8.83f},Q{-2,85,76,12.26f},
              Q{12,92,79,12.84f},Q{26,90,77,11.68f},Q{35,83,63,7.74f},
              Q{46,76,44,.072f}},.643f,16,40,Z,.617f);
        lock({Q{-2,71,76,1.39f},Q{-13,76,87,4.31f},Q{-19,94,88,6.64f},
              Q{-12,110,79,8.31f},Q{13,121,65,9.29f},Q{31,118,40,6.2f},
              four(V{51,113,23}+floatUp,.073f)},.647f,11,43,unit(Y+Z*.5f),1.26f);
        combType=FLARE;
        // A secondary ridge turns to the side rather than joining the
        // large curl. The hook below it finishes forward of the skin.
        lock({Q{15,81,84,1.42f},Q{26,96,87,6.61f},Q{48,106,75,8.52f},
              Q{65,105,55,9.64f},Q{76,98,37,7.69f},Q{83,99,18,4.51f},
              four(V{88,110,9}+floatUp,.038f)},.732f,14,41,unit(Y+Z),1.27f);
        lock({Q{12,71,60,2},Q{28,79,82,6.83f},Q{44,85,79,10.39f},
              Q{56,78,71,9.73f},Q{65,65,68,6.31f},Q{65,55,63,3.86f},
              four(V{60,44.18f,61}+hook,.061f)},.734f,12,39,Z,.942f);
        lock({Q{11,69,71,1},Q{25,78,88,5.83f},Q{41,83,87,6.89f},
              Q{54,78,79,4.68f},Q{62,67,71,3.27f},four(V{64,54,66}+hook,.096f)},.625f,11,37,Z,1.114f);
        combType=TUFT;
        // A temple lock picks up the key before reversing into the side.
        lock({Q{-36,69,58,4},Q{-53,75,64,9.36f},Q{-72,72,55,11.24f},
              Q{-84,56,33,8.88f},Q{-87,45,13,5.21f},four(V{-95,48,2}+floatUp,.05f)},.712f,14,37,unit(Z-X),1.133f);
        lock({Q{-36,67,56,2},Q{-52,81,68,6.36f},Q{-74,84,58,8.44f},
              Q{-89,74,41,5.11f},Q{-95,60,29,2.23f},four(V{-94,53,24}+floatUp,.076f)},.646f,11,37,unit(Z-X),1.284f);
        combType=FLARE;
        Dice strays{67032};
        lock({Q{18,74,59,1.31f},Q{32,86,69,8.61f},Q{46,91,67,10.71f},
              Q{58,83,63,9.78f},Q{65,70,56,6.76f},Q{66.3f,59,53,5.21f},
              four(V{64,50,53.7f}+hook*.66f,3.21f),four(V{58,44,58}+hook,.069f)},
              .808f,15,49,unit(Z+X*.318f),.887f,true,true);
        lock({Q{23,81,63,1.34f},Q{37,93,70,4.83f},Q{53,90,71,5.01f},
              Q{64,77,64,3.86f},Q{68,62,57,2.72f},four(V{67,54,55}+hook*.61f,1.31f),
              four(V{60,45,59}+hook,.031f)},.726f,10,43,unit(X+Z),1.19f,true,true);
        lock({Q{16,101,56,4},Q{34,115,77,8.37f},Q{51,117,69,10.11f},
              Q{65,110,49,8.71f},Q{84,106,31,5.56f},Q{93,109,17,2.11f},
              four(V{96,111,8}+floatUp,.094f)},.64f,12,44,unit(Y+Z),1.12f);
        lock({Q{28,91,49,3},Q{46,102,72,12.71f},Q{63,96,61,14.24f},
              Q{73,79,51,11.03f},Q{88,65,43,6.13f},Q{93,66,34,2.46f},
              four(V{94,72,26}+hook,.049f)},.68f,13,41,unit(X+Z),.94f);
        lock({Q{38,82,46,4},Q{52,94,74,8.7f},Q{64,84,69,11.28f},
              Q{78,67,52,9.17f},Q{88,62,44,5.77f},
              four(V{92,66,37}+hook,.056f)},.677f,11,39,unit(X+Z),1.14f);
        // Leave a few fine arcs separate from the mass of the quiff.
        for(int i=0;i<16;i++){
            float s=strays.range(-56,21),y=strays.range(110,123)-.0044f*sq(s),z=strays.range(21,63);
            float r=strays.range(.078f,.311f);
            V tip=V{s+26,y+strays.range(4,21),z-34}+floatUp;
            g.curve({Q{s-7,y-34,z,r*.72f},Q{s-17,y-9,z+11,r},
                Q{s-7,y+7,z+5,r*.83f},Q{s+14,y+9,z-14,r*.58f},four(tip,.037f)},
                pigment(strays.range(.91f,1.93f)),27,4);
        }
    }
    void curls(){
        combType=CREST;
        // A rolled fringe turns back over the hairline. The darker
        // interior is visible between two raised arcs as he looks up.
        V up=top*.69f+ends*.24f;
        V tail=top*.31f+ends*.87f;
        // The crest above the curl breaks in two, sweeps out, and
        // tucks under the side part.
        lock({Q{-14,65,67,4.19f},Q{-22,80,92,9.66f},Q{-16,99,96,12.76f},
              Q{1,116,82,13.98f},Q{26,122,61,13.21f},Q{47,117,44,9.65f},
              Q{64,106,23,5.83f},four(V{77,102,11}+up,.06f)},.742f,15,44,unit(Z+Y),1.02f);
        lock({Q{-24,80,79,1},Q{-30,97,89,5.69f},Q{-20,115,77,7.02f},
              Q{-3,126,61,7.23f},Q{16,131,34,6.61f},
              Q{30,136,13,5.56f},four(V{39,143,-4}+up,.054f)},.588f,11,38,Y,1.19f);
        lock({Q{23,75,68,.89f},Q{34,87,89,7.44f},Q{47,88,86,10.71f},
              Q{60,80,74,9.72f},Q{65,67,69,7.32f},Q{65,53,67,3.52f},
              four(V{59,42,61}+tail,.048f)},.61f,13,41,Z,.873f);
        lock({Q{21,73,70,.23f},Q{29,81,92,2.83f},Q{42,82,90,3.46f},
              Q{54,76,83,2.81f},Q{61,65,73,1.02f},four(V{62,53,69}+tail,.036f)},
              .48f,7,31,Z,1.237f);
        combType=PLAIN;
        // Shorter ridges leave the sideburn and turn together above the ear.
        Dice fine{131145};
        for(float s:{-1.f,1.f}){
            V side=unit(s*X+.47f*Z);
            lock({Q{58*s,63,43,.47f},Q{70*s,47,46,7.73f},Q{76*s,25,36,10.86f},
                Q{78*s,6,23,7.96f},Q{75*s,-8,14,4.38f},Q{71*s,-21,13,.36f}},
                .512f,9,34,side,.727f);
            for(int j=0;j<5;j++){
                float k=9.35f*j;
                float y=16+k+fine.sym()*2.44f;
                float start=32-.48f*k;
                V n=unit(s*X+(.47f-.017f*k)*Z);
                float shift=7.1f*sinf(j*1.12f+s);
                lock({Q{s*68,y+11,start+3,1.24f},Q{s*79,y+6,start+5,5.31f},
                    Q{s*(86.7f+shift*.53f),y+2,start-7,7.14f},
                    Q{s*(86+shift*.71f),y-4,start-19,5.67f},Q{s*82,y-12,start-29,2.92f},
                    four(V{s*84,y-13,start-39}+up*.3f,.11f)},.686f,7,31,n,.914f+fine.sym()*.177f);
            }
        }
    }
    void returnCurl(){
        V move=top*.43f+ends*.36f;
        combType=ROLL;
        // The visible underside springs from a narrow line of follicles,
        // bends out over the brow and rolls back into the longer sweep.
        // The fibres on the underside are sheltered from the sky.
        lock({Q{1,72,53,1.81f},Q{1,75,68,7.63f},Q{4,80,79,12.37f},
              Q{7,87,82,14.71f},Q{9,94,78,15.88f},Q{13,101,69,13.46f},
              Q{30,110,59,8.41f},four(V{53,104,47}+move,.37f)},.738f,17,48,unit(Z+Y*.2f),.59f,true);
        lock({Q{8,70,57,1.18f},Q{8,75,74,5.06f},Q{11,81,82,9.94f},
              Q{14,91,81,10.81f},Q{17,98,74,9.87f},Q{22,102,65,6.48f},
              Q{36,109,56,5.31f},four(V{55,105,39}+move,.053f)},.638f,12,37,Z,.711f,true);
        lock({Q{-9,72,57,1.31f},Q{-7,75,73,7.26f},Q{-6,83,82,7.13f},
              Q{-6,95,82,7.86f},Q{3,103,71,10.34f},Q{12,110,60,9.76f},
              Q{25,114,48,6.27f},four(V{39,111,26}+move,.044f)},.77f,12,45,unit(Y+Z),.73f,true);
        lock({Q{-5,69,64,.91f},Q{-11,75,82,3.96f},Q{-13,88,87,4.27f},
              Q{-6,99,85,5.39f},Q{6,104,79,5.64f},Q{19,100,76,5.37f},
              Q{28,94,69,3.36f},four(V{33,87,64}+move,.049f)},.81f,12,42,Z,.879f,true);
        lock({Q{-5,71,71,.097f},Q{-9,78,83,1.21f},Q{-7,87,89,2.28f},
              Q{-2,95,90,2.65f},Q{6,98,89,2.74f},Q{15,96,88,2.78f},
              Q{23,91,87,2.13f},four(V{28,82,83}+move,.039f)},.75f,9,39,Z,1.611f,true);
        combType=TUFT;
        lock({Q{-12,76,81,1.16f},Q{-29,79,94,7.51f},Q{-36,98,91,10.16f},
            Q{-26,116,72,9.84f},Q{-4,128,54,9.03f},Q{27,129,22,6.31f},
            four(V{48,123,3}+move,.078f)},.673f,13,45,unit(Y+Z),1.234f);
        combType=FLARE;
        // Return along the temple. Let the smaller hook clear the
        // forehead before curling back towards the skin.
        lock({Q{5,72,50,1.96f},Q{12,73,63,6.23f},Q{19,75,71,7.94f},
              Q{30,75,69,7.98f},Q{41,74,61,8.39f},Q{50,70,54,7.12f},
              Q{59,59,47,4.92f},Q{60,53,37,.13f}},.73f,12,40,Z,.894f,true);
        lock({Q{10,71,60,.58f},Q{24,82,68,5.34f},Q{37,87,69,8.72f},
              Q{50,85,65,9.68f},Q{61,78,62,8.16f},Q{65,66,56,6.45f},
              Q{66,56,54,4.24f},four(V{63,49,55}+move*.71f,2.84f),
              four(V{58,44,58}+move,.027f)},.747f,13,48,Z,.752f,true,true);
        lock({Q{12,73,62,1.03f},Q{18,76,73,4.43f},Q{29,80,79,5.21f},
              Q{39,83,81,6.41f},Q{46,78,79,5.87f},Q{49,68,76,3.45f},
              four(V{49.9f,58,70.61f}+move*.827f,1.469f),four(V{49.6f,50,68.41f}+move,.024f)},.686f,10,41,Z,.914f,true);
        lock({Q{14,74,70,.63f},Q{18,77,79,2.88f},Q{29,82,85,3.59f},
              Q{39,84,86,3.04f},Q{46,79,83,2.86f},Q{51,67,78,1.64f},
              four(V{51,56,74}+move,.048f)},.63f,9,42,unit(Z+Y*.18f),1.41f,true);
        lock({Q{17,83,71,1.37f},Q{24,91,82,5.58f},Q{35,94,85,5.93f},
              Q{49,92,78,6.84f},Q{58,84,71,6.39f},Q{66,68,59,3.93f},
              four(V{63,54,58}+move,.04f)},.67f,11,40,Z,1.047f,true);
        lock({Q{18,78,73,1.36f},Q{26,86,83,3.73f},Q{42,87,83,3.84f},
              Q{58,79,71,3.91f},Q{65,69,62,3.21f},four(V{72,59,55}+move,.014f)},
              .63f,9,36,Z,1.073f,true);
        combType=TUFT;
        // A narrower roll tucked to the left. Let it reach over the
        // darkest part of the crest before turning back to the crown.
        lock({Q{-24,69,51,1.24f},Q{-24,76,69,9.29f},Q{-24,84,81,12.12f},
             Q{-23,97,86,12.03f},Q{-16,108,78,12.62f},Q{-6,117,69,11.92f},
             Q{11,124,47,11.03f},four(V{28,126,27}+move,.18f)},
             .782f,16,47,unit(Z+Y*.38f),.88f,true);
        lock({Q{-14,69,65,.98f},Q{-19,77,81,5.46f},Q{-19,89,91,6.74f},
             Q{-14,103,90,6.38f},Q{-3,112,81,6.71f},Q{13,120,63,6.38f},
             Q{30,122,44,4.32f},four(V{52,109,26}+move,.078f)},
             .673f,12,45,unit(Y+Z),1.331f,true);
        lock({Q{-16,71,71,.62f},Q{-19,78,82,2.11f},Q{-19,88,94,2.73f},
             Q{-13,99,96,2.67f},Q{-2,105,92,2.93f},Q{10,108,87,2.32f},
             four(V{27,104,76}+move,.081f)},.671f,9,40,Z,1.037f,true);
        combType=FLARE;
        lock({Q{8,80,79,2.89f},Q{26,95,90,7.94f},Q{51,100,84,8.87f},
            Q{69,102,47,6.28f},Q{83,103,23,4.68f},
            four(V{92,114,-17}+move,.023f)},.681f,12,45,unit(Y+Z),1.12f);
        combType=TUFT;
        V left=unit(-X+Z*.45f);
        lock({Q{-36,71,47,2.32f},Q{-54,82,66,9.11f},Q{-76,88,54,8.71f},
            Q{-91,78,39,7.08f},Q{-98,60,28,4.81f},Q{-101,51,24,2.99f},
            four(V{-108,50,18}+move,.086f)},.784f,13,41,left,1.29f);
        lock({Q{-52,62,39,.97f},Q{-65,60,49,7.27f},Q{-78,53,43,8.64f},
            Q{-87,44,34,6.61f},Q{-91,31,26,3.14f},
            four(V{-93,28,24}+move,.062f)},.742f,10,37,left,1.048f);
        lock({Q{-68,36,33,1.02f},Q{-79,45,36,6.98f},Q{-88,55,39,5.19f},
            Q{-94,68,44,3.46f},four(V{-87,76,51}+move,.037f)},.741f,8,35,left,.837f);
        combType=CREST;
        // Two visible ridges rise from behind the roll, climbing
        // along the crown before becoming a single raised tip.
        lock({Q{-8,92,74,2.41f},Q{4,106,84,6.83f},Q{24,117,82,9.39f},
              Q{49,115,68,8.24f},Q{63,107,43,6.81f},Q{74,102,21,5.46f},
              four(V{85,104,9}+move,2.91f),four(V{90,111,5}+move,.07f)},.721f,16,41,unit(Y+Z),1.19f,true);
        lock({Q{-17,88,76,3.1f},Q{-13,102,87,5.65f},Q{3,112,87,6.06f},
              Q{23,115,83,6.11f},Q{41,110,75,5.21f},Q{64,105,46,3.91f},
              four(V{77,102,22}+move,1.76f),four(V{86,106,6}+move,.064f)},.688f,10,41,unit(Y+Z),1.31f,true);
        lock({Q{-17,100,56,1.19f},Q{-6,114,69,3.74f},Q{6,120,66,4.69f},
              Q{19,123,58,4.32f},four(V{31,128,39}+move,3.42f),four(V{39,132,24}+move,.043f)},
              .76f,10,34,unit(Y+Z),1.18f,true);
        // The two thin streaks overlap at the crown of the roll and
        // taper to separate points. Match their depth to the front of
        // the undercoat, including the bend toward the shorter hook.
        Dice strays{37820};
        for(int i=0;i<17;i++){
            float j=strays.sym(),q=strays.sym();
            float r=i<3?.197f:strays.range(.071f,.131f);
            float t=i<9?0:2.24f;
            float u=1.039f*j+.68f*q;
            q=.831f*q-.23f;
            auto tint=Paint(rgb(i%3==0?0x735d54:0x43342b)*strays.range(.691f,1.14f),HAIR,.493f);
            g.curve({Q{-4,72,64,.031f},Q{-9+j+t,77,79+q,r*.38f},
                Q{-8.6f+j+t,85.79f+q,86.72f+q,r*.718f},Q{-3+j+t,93+q-t,87.1f+q,r},
                Q{5.41f+j,97.1f+u-t,87.28f+q,.979f*r},Q{13.77f,96.91f+u-t,87.34f+q,r},
                Q{21.49f-t,92.19f+u,85.96f+q,r*.87f},Q{26.42f-t,84.22f+q,84.1f+q,r*.561f},
                four(V{28-t,78,79}+move,.023f)},tint,49,5);
        }
        // Fine fibres cross the right-hand wave. Their reflections
        // split as the part turns away from the overhead light.
        for(int i=0;i<18;i++){
            float a=strays.sym(),b=strays.sym();
            float t=i<9?0:3.19f;
            float w=i%7==0?.156f:strays.range(.064f,.119f);
            b=1.19f*b-.64f;
            auto tint=Paint(rgb(i%3?0x38312c:0x604e3d)*strays.range(.727f,1.08f),HAIR,.493f);
            g.curve({Q{20,75,65,.071f},Q{26+a,81-t,74+b,.281f*w},
                 Q{32+a,86+a-t,77+b,.856f*w},Q{39+a,86.6f+a-t,78+b,w},
                 Q{44+a,82.4f+a-t,77+b,.77f*w},Q{48+a,77+a-t,74+b,.509f*w},
                 four(V{49,68-t,68}+move,.027f)},tint,38,5);
        }
        for(int i=0;i<13;i++){
            float a=strays.sym(),b=strays.sym();
            float w=strays.range(.062f,.135f);
            b=1.483f*b-2.179f;
            auto tint=Paint(rgb(i%5?0x271b15:0x473428)*strays.range(.84f,1.14f),HAIR,.494f);
            g.curve({Q{18,91,70,.05f},Q{28+a,96,77+b,w*.56f},Q{39,99+a,79+b,w},
                 Q{51+a,96+a,77+b,.96f*w},Q{61+a,91+a,70+b,.74f*w},
                 Q{66,86,60+b,.028f}},tint,36,4);
        }
    }
    void taper(){
        // Waves narrow into the sideburn above each ear. Higher up, the
        // lifted points turn towards the occiput in alternating directions.
        for(float s:{-1.f,1.f}){
            V side=unit(s*X-.34f*Z),sweep=unit(s*X+.69f*Y);
            float sidePart=s>0?1:.76f;
            V shift=ends*.27f+top*.33f;
            lock({Q{s*31,92,42,4},Q{s*53,96,40,12},Q{s*69,85,26,14},
                  Q{s*83,77,3,14},Q{s*85,65,-24,10.2f},Q{s*78,59,-53,6},
                  four(V{s*81,46,-73}+shift,.037f)},.714f,12,39,sweep,.987f);
            lock({Q{s*53,76,37,3},Q{s*69,78,31,10.74f},Q{s*83,68,15,14.47f},
                  Q{s*87,57,-6,12.11f},Q{s*92,51,-29,6},four(V{s*98,52,-46}+shift,.049f)},
                  .669f,11,38,side,1.071f);
            lock({Q{s*48,71,39,5},Q{s*74,65,32,13},Q{s*84,49,18,12.53f},
                  Q{s*84,46,-2,11},Q{s*89,39,-25,8},
                  Q{s*91,28,-46,4},four(V{s*90,19,-57}+shift,.03f)},.722f,10,37,s*X,.8f);
            lock({Q{s*51,55,39,.21f},Q{s*71,51,31,7.12f},Q{s*76,46,29,10.43f},
                  Q{s*83,32,13,11.28f},Q{s*86,22,2,5.86f},Q{s*85,15,-24,.046f}},
                  .637f,8,39,s*X,.84f);
            lock({Q{s*56,42,38,.25f},Q{s*66,36,35,4.31f},Q{s*72,31,30,4.42f},
                  Q{s*78,26,22,5.84f},Q{s*82,13,13,4.02f},Q{s*79,9,1,.034f}},
                  .51f,9,32,unit(s*X+Z*.416f),.927f);
            lock({Q{s*42,57,46,1},Q{s*59,58,52,8.87f},Q{s*67,47,45,9.27f},
                  Q{s*70,34,39,6.25f},Q{s*76,24,27,4.63f},Q{s*76,12,21,.055f}},.673f,9,33,unit(s*X+Z),.816f);
            lock({Q{s*56,57,39,.12f},Q{s*68,49,42,6.71f},Q{s*76,40,33,8.33f},
                  Q{s*82,31,21,6.14f},Q{s*82,22,8,2.9f},Q{s*84,17,-4,.05f}},.62f,9,29,s*X,1.018f);
            lock({Q{s*53,74,47,2},Q{s*73,64,36,7*sidePart},Q{s*83,59,28,8*sidePart},
                  Q{s*91,60,10,5.27f*sidePart},Q{s*91,62,2,2.69f*sidePart},
                  four(V{s*89,66,-4}+shift*.53f,.046f)},.57f,8,29,s*X,1.144f);
            lock({Q{s*67,83,13,2},Q{s*80,82,-12,9},Q{s*82,71,-34,12},
                  Q{s*79,58,-53,9.31f},Q{s*84,49,-70,5},
                  four(V{s*86,50,-87}+shift,.047f)},.547f,10,35,sweep,1.01f);
            lock({Q{s*34,104,-22,2},Q{s*57,96,-31,12},Q{s*64,83,-53,13.2f},
                  Q{s*65,69,-67,10.6f},Q{s*69,59,-82,5.51f},
                  four(V{s*78,60,-93}+shift,.077f)},.591f,11,35,sweep,.866f);
            lock({Q{s*54,62,-42,3},Q{s*71,58,-58,10},Q{s*78,42,-62,11},
                  Q{s*81,24,-65,7.33f},Q{s*81,13,-72,4.61f},Q{s*74,2,-79,.064f}},
                  .656f,8,33,side,.941f);
        }
    }
    // Short, fine growth tracks the skull before it lifts into the long
    // waves. Partings share a bend and a root height, with shorter hairs
    // slipping under their neighbours at the widow's peak.
    void babyHair(){
        Dice tuft{0xc78412};
        for(int group=0;group<241;group++){
            float centre=tuft.range(-1.21f,1.21f);
            float layer=tuft.range(-3.2f,1.5f);
            float comb=-.031f+.116f*sinf(3.67f*centre)+.052f*sinf(7.81f*centre)+tuft.sym()*.046f;
            float arch=tuft.range(.67f,3.04f);
            for(int j=0;j<6;j++){
                float a=centre+tuft.sym()*.027f;
                float start=line(a)+layer+tuft.sym()*1.71f-1.51f*sq(cosf(3.9f*a));
                float radius=tuft.range(.061f,.174f);
                float length=tuft.range(6.2f,14.6f);
                float drift=comb+tuft.sym()*.028f;
                float bow=tuft.sym()*.021f;
                float lift=arch+tuft.range(.1f,1.04f);
                auto shade=pigment(tuft.range(.91f,1.68f));
                shade.rough=.529f;
                auto knot=[&](float t){
                    float angle=a+drift*t+bow*sinf(t*pi);
                    float v=start+length*t;
                    float x=h.width(v)*sinf(angle);
                    V p={x,v,h.contour(x,v,cosf(angle))};
                    return p+axis(p)*(-.047f+.49f*t+lift*t*t);
                };
                std::array<V,4> curl{knot(0),knot(.33f),knot(.67f),knot(1)};
                g.tube(6,3,[&](float t){
                    float size=.013f+radius*ss(-.09f,.61f,t)*(1-.66f*sq(t));
                    return four(spline(curl,t)+ends*(.058f*t*t),size);
                },shade,X);
            }
        }
    }
    void hairline(){
        // Soft irregular roots on the temples rather than a hard cut.
        for(float s:{-1.f,1.f})for(int i=0;i<105;i++){
            float a=s*rng.range(.02f,1.366f);
            float y=line(a)+rng.range(-4.7f,1.83f);
            float x=h.width(y)*sinf(a);
            V start={x,y,h.contour(x,y,cosf(a))};
            V n=axis(start),t=unit(cross(n,Y));
            float w=rng.range(.062f,highDetail?.169f:.28f);
            float drift=rng.range(-1,4)*s;
            V air=ends*.17f;
            g.curve({four(start+n*.12f,.029f),four(start+n*.84f+Y*1.37f+t*drift*.31f,w),
                four(start+n*3.64f+Y*5.72f+t*drift,w*.83f),
                four(start+n*3.77f+Y*14+t*drift*2+air,.022f)},Paint(base*rng.range(.72f,1.51f),HAIR,.534f),11,4,t);
        }
    }
    // Short growth where the longer locks meet the skin. Work in the
    // surface coordinates of the head so that a raised brow cannot
    // detach the first few millimetres of a hair from the forehead.
    void temples(){
        Dice fine{161783};
        for(float s:{-1.f,1.f}){
            for(int i=0;i<237;i++){
                float b=fine.range(.941f,1.562f);
                float a=s*b;
                float y=line(a);
                float fringe=fine.range(-6.74f,3.48f);
                if(h.man&&b>1.19f&&b<1.43f)fringe-=3.13f;
                float rootY=y+fringe;
                float len=fine.range(7.1f,19.8f);
                float bend=fine.range(-.083f,.032f);
                float radius=fine.range(.082f,.311f)*(h.man?1.f:.761f);
                float lift=fine.range(.68f,3.84f);
                auto dye=pigment(fine.range(.69f,1.73f));
                auto pos=[&](float t){
                    float angle=a+s*bend*t;
                    float v=rootY+t*len;
                    float x=h.width(v)*sinf(angle);
                    V origin={x,v,h.contour(x,v,cosf(angle))};
                    float offset=.01f+.3f*t+lift*(.544f*t+.456f*ss(0,.51f,t));
                    return origin+axis(origin)*offset;
                };
                std::array<V,4> arc{pos(0),pos(.33f),pos(.66f),pos(1)};
                g.tube(7,3,[&](float t){
                    float size=.028f+radius*sinf(pi*t*.886f);
                    return four(spline(arc,t)+ends*(.09f*t*t),size);
                },dye,X);
            }
            if(!h.man)continue;
            // An extra curl on each side catches the rim below the ear.
            lock({Q{s*59,19,-35,.63f},Q{s*73,-2,-41,8},Q{s*68,-25,-42,8.71f},
                  Q{s*65,-40,-47,5.56f},Q{s*57,-51,-44,3.24f},Q{s*49,-62,-46,.057f}},.7f,9,38,unit(s*X-Z),.915f);
            lock({Q{s*36,8,-61,2},Q{s*59,-9,-65,10},Q{s*61,-29,-58,8.53f},
                  Q{s*55,-48,-58,6.3f},Q{s*46,-61,-49,3.13f},Q{s*39,-66,-44,.043f}},.682f,9,38,unit(s*X-Z),1.13f);
            // Snap the sideburn into three overlapping partings. The
            // forward edge is fine and uneven. Leave the helix exposed.
            V normal=unit(s*X+.38f*Z);
            lock({Q{s*59,47,31,1},Q{s*74,33,33,6.23f},Q{s*76,15,22,7},
                  Q{s*76,1,19,6.1f},Q{s*73,-21,13,.079f}},.43f,12,27,normal,.84f);
            lock({Q{s*54,46,38,.17f},Q{s*69,36,42,3.61f},Q{s*74,25,34,4.61f},
                  Q{s*74,14,26,3.21f},Q{s*75,-2,23,.04f}},.42f,10,27,normal);
            lock({Q{s*69,18,19,1.2f},Q{s*78,6,20,4.13f},Q{s*75,-8,15,3.62f},Q{s*72,-22,13,.084f}},.39f,7,19,normal,.843f);
            for(int i=0;i<26;i++){
                float shift=fine.range(-5.67f,5.67f);
                float y=fine.range(-20.9f,-11.8f);
                float r=fine.range(.096f,.34f);
                g.curve({Q{s*74,22,26+shift,r*.73f},Q{s*79,11,23+shift,r},
                        Q{s*77,1,21+shift,r*.91f},Q{s*75,y,16+shift,.021f}},pigment(fine.range(.633f,1.52f)),11,4,normal);
            }
        }
    }
    void crop(){
        // Okafor's closely cut grey coils. Fit the cap to the same skull
        // as the expression mesh. The edge drops into the sideburns.
        auto behind=[](float a){return ss(1.40f,1.58f,fabsf(a));};
        auto cap=[&](float a,float t){
            static constexpr P hairline[]={{0,63},{.48,66},{.73,55},{.96,44},
                {1.13,33},{1.31,8},{1.39,-17},{1.51,9},{1.72,10},{1.86,-4},
                {2.1,-43},{2.6,-54},{pi,-54}};
            float edge=profile(hairline,fabsf(a))+.62f*sinf(a*7.3f+.4f)+.31f*sinf(a*17.1f);
            float y=mix(edge,107.995f,1-sq(1-t));
            float x=sinf(a)*h.width(y);
            V p={x,y,h.contour(x,y,cosf(a))};
            V n=axis(p);
            // It rises out of the skin steeply: a shallow edge would cross the skin's facets in a zigzag. Behind the ears
            // and down the nape it comes up slowly out of the short hair there (Head::scruff).
            float volume=-2.9f+2.7f*ss(0,.019f,t)+ss(0,mix(.092f,.34f,behind(a)),t)*(7.26f+1.8f*ss(0,.94f,t));
            return p+n*(volume+.47f*cosf(37*a+32*t)*ss(1,.74,t));
        };
        g.patch(162,58,[&](float u,float t){
            float a=(u-.5f)*tau;V p=cap(a,t);
            // The scalp shows through where the hair begins.
            return Vertex(p,Paint(mix(h.complexion*V{.86f,.82f,.80f},rgb(0x5d5752),std::max(ss(.004f,.085f,t),behind(a))),BEARD,.9f),Q{p.x+.51f*p.z,p.y-.49f*p.z,-2,0});
        },true);
        for(int j=0;j<14200;j++){
            float a=rng.range(-pi,pi),t=rng.range(.0f,.955f);
            if(rng()>.30f+.70f*(1-t))continue; // rows get shorter towards the crown
            V o=cap(a,t),n=axis(o);
            V x=unit(cross(n,Y)),z=cross(n,x);
            // Neighbouring coils spring up together in small tufts. The first row is short and sparse.
            float tuft=sinf(.52f*o.x+2.1f*sinf(.23f*o.z))*sinf(.47f*o.z+1.7f*sinf(.27f*o.y))*sinf(.44f*o.y);
            float first=std::max(ss(0,.07f,t),.85f*behind(a));if(rng()>.42f+.58f*first)continue;
            float length=rng.range(2.1f,3.7f)*(.34f+.66f*first)*(1+.26f*tuft);
            float offset=rng.range(0,tau),turn=rng.range(5.1f,7.4f),wide=rng.range(.72f,1.16f)*(.6f+.4f*first);
            float r=rng.range(.25f,.46f)*(.7f+.3f*first);
            // Silver at the temples and along the front, darker over the crown and at the nape.
            float temple=bell((fabsf(a)-1.12f)/.52f)*ss(70,20,o.y),front=ss(.34f,.0f,t)*ss(1.3f,.5f,fabsf(a));
            float white=.36f+.34f*temple+.20f*front-.14f*ss(1.9f,2.7f,fabsf(a))+.16f*tuft;
            V dye=mix(rgb(0x4f4945),rgb(0xb8b4ad),sat(white+rng.range(-.22f,.22f)));
            size_t begin=g.v.size();
            g.tube(6,3,[&](float u){
                float theta=offset+turn*u;
                V d=x*(wide*cosf(theta))+z*(wide*sinf(theta)-1.1f*u);
                return four(o+n*(length*u-.5f)+d,r*(1-.66f*u*u));
            },Paint(dye,BEARD,.92f),x);
            Head::nap(g,begin,n,.72f);
        }
    }
    // Separate growing directions above and below the pinna. The first
    // bends are tucked under the tie. A few hairs work loose and follow
    // a different radius at the nape. Guide positions are in millimetres.
    void highPart(){
        combType=PART;
        V n=unit(Y+Z*.83f);
        // Radial sections start almost normal to the centre part, turn
        // over the ridge and merge with the two sweeps below the bend.
        for(int i=0;i<5;i++){
            float u=i/4.f;
            float y=3.36f*sinf(u*3.23f);
            lock({Q{24.f+u*7,84+u*1.4f,43+u*11,1.26f},
               Q{24.f+u*7,96.f-u*3.64f,59+u*6,4.84f},
               Q{16.f+u*11,98+y-u*4.86f,74+u*5,5.41f},
               Q{6.f+u*14,90+y-u*11.44f,84+u*4,4.94f},
               Q{-4.f+u*15,80-u*15,89+u*4,4.12f},
               Q{-13.f+u*16,64-u*12,93+u*3,2.41f},
               Q{-29.f+u*20,48-u*10,88+u*4,.06f}},
               .674f,9,39,n,.927f+.271f*u);
        }
        combType=PLAIN;
    }
    void earTendrils(){
        combType=PLAIN;
        Dice curl{701931};
        V fly=ends*1.27f;
        for(float s:{-1.f,1.f}){
            V normal=unit(s*X-Z*.38f);
            lock({Q{58*s,-27,-23,.231f},Q{61*s,-38,-17,5.37f},
                  Q{61*s,-46,-24,6.6f},Q{58*s,-48,-37,7.58f},
                  Q{55*s,-45,-55,8.28f},Q{47*s,-39,-69,9.31f},
                  Q{39*s,-28,-78,9.43f},Q{22*s,-7,-85,.061f}},.767f,10,36,normal,.913f);
            lock({Q{61*s,-29,-11,1.44f},Q{66*s,-38,-16,3.13f},
                  Q{65*s,-41,-32,4.87f},Q{62*s,-40,-47,5.71f},
                  Q{58*s,-32,-65,4.13f},Q{46*s,-9,-78,.07f}},.58f,7,34,normal,1.183f);
            if(s>0)continue;
            combType=TIP;
            // Three progressively shorter arcs seen in the gap between
            // the ear and the cardigan. Offset the phase on each strand.
            std::array<V,6> a={V{-68,-16,-24},V{-70,-33,-11},V{-72,-46,-18},
                                V{-76,-54,-26},V{-76,-65,-30},V{-70,-78,-28}};
            std::array<V,6> b={V{-69,-24,-23},V{-70,-34,-16},V{-71,-46,-23},
                                V{-73,-53,-35},V{-76,-63,-39},V{-73,-73,-37}};
            std::array<V,6> c={V{-67,-19,-35},V{-67,-29,-25},V{-69,-44,-27},
                                V{-69,-55,-34},V{-67,-67,-33},V{-61,-73,-27}};
            for(int part=0;part<3;part++){
                int n=highDetail?9:5;
                for(int j=0;j<n;j++){
                    float bend=curl.range(-1.52f,1.63f);
                    float arch=curl.range(-1.23f,1.41f);
                    float length=curl.range(.908f,1);
                    float width=j==0?.48f:curl.range(.066f,.196f);
                    auto color=pigment(curl.range(.712f,1.56f));
                    g.tube(28,j==0?6:3,[&](float t){
                        V p=spline(part==0?a:part==1?b:c,t*length);
                        float k=sinf(pi*t);
                        p+=X*(bend*(k+.57f*t))+Z*(arch*k)+fly*(.86f-.13f*part)*sq(t);
                        return four(p,width*(.14f+.86f*ss(0,.39f,t))*ss(1.013f,.479f,t)+.011f);
                    },color,normal);
                }
            }
            // A soft loop against the window breaks the outline of
            // the updo. It is deliberately finer than the face curl.
            lock({Q{-49,51,-78,.12f},Q{-75,28,-77,1.44f},
                  Q{-82,11,-77,1.81f},Q{-82,-6,-81,1.32f},
                  Q{-78,-23,-68,1.17f},Q{-70,-36,-45,.85f},
                  Q{-56,-45,-38,.046f}},.64f,4,39,normal,.97f);
            for(int j=0;j<6;j++){
                float t=j*.437f;
                float r=j==0?.364f:curl.range(.087f,.167f);
                V lift=fly*(.58f+.094f*j);
                g.curve({Q{-68,56,-63,.081f},Q{-81,36,-78,r},
                    Q{-85-t,16,-83,r},Q{-83,-6-t,-77,r*.933f},
                    four(V{-85+t,-18,-68}+lift*.32f,r*.77f),
                    four(V{-93,-29,-67+t}+lift*.46f,r*.69f),
                    four(V{-98+t,-45,-66}+lift*.69f,r*.453f),
                    four(V{-90,-62+t,-52}+lift,.014f)},pigment(curl.range(.77f,1.46f)),36,4,normal);
            }
            combType=PLAIN;
        }
    }
    // The line of short hairs at the part does not follow the edge of
    // the large wave. It rises beside the front curl, then folds under it.
    void browWave(){
        combType=FLARE;
        V sway=top*.28f+ends*.41f;
        lock({Q{7,72,57,.68f},Q{18,77,73,4.87f},Q{32,81,76,6.93f},
             Q{39,76,73,5.67f},Q{43,69,70,4.67f},
             four(V{46,59,67}+sway*.77f,1.74f),four(V{46,54,64}+sway,.039f)},
             .629f,10,40,unit(Z+X*.4f),.858f,true);
        lock({Q{7,76,64,.33f},Q{23,80,77,2.44f},Q{32,82,79,3.02f},
             Q{38,78,77,2.61f},Q{43,70,73,1.59f},Q{46,62,70,.99f},
             four(V{47,54,67}+sway,.03f)},.601f,7,39,Z,1.281f,true);
        combType=ROLL;
        V guide=unit(Z-Y*.43f);
        lock({Q{-33,64,46,.241f},Q{-29,72,58,2.93f},Q{-25,75,68,4.7f},
            Q{-23,77,74,6.536f},Q{-17,76,81,6.418f},Q{-9,79,79,5.94f},Q{9,83,64,.184f}},
             .793f,12,39,guide,.781f,true);
        lock({Q{-22,67,54,.69f},Q{-21,71,64,2.41f},Q{-17,73,74,4.42f},
             Q{-12,74,79,3.88f},Q{-6,74,76,2.93f},Q{4,75,69,.17f}},
             .671f,9,33,guide,.721f,true);
        // The topmost strand reverses the line of the roll and
        // describes a short S against the sky before it falls back.
        combType=CREST;
        lock({Q{-17,104,31,1.27f},Q{4,115,47,4.47f},Q{22,120,49,4.26f},
            Q{34,121,52,3.54f},four(V{43,126,53}+sway,1.61f),
            four(V{49,131,54}+sway*1.21f,.024f)},.634f,7,36,Y,1.16f,true);
        lock({Q{14,106,43,1.51f},Q{22,115,51,3.62f},Q{34,119,55,3.13f},
            Q{44,124,56,1.91f},four(V{47,130,55}+sway,.022f)},.617f,6,33,Y,.931f,true);
        // Lighter, short curls at the part over the temples continue
        // the direction of the ridge above. Keep the cheek clear.
        combType=PLAIN;
        for(float s:{-1.f,1.f}){
            V n=unit(X*s+Z*.228f);
            lock({Q{s*59,34,38,1.07f},Q{s*68,18,30,5.41f},Q{s*72,1,23,5.69f},
                 Q{s*73,-14,19,3.63f},Q{s*72,-21,18,2.33f},Q{s*69,-26,20,.092f}},
                 .654f,7,29,n,.85f,true);
            lock({Q{s*64,16,28,.143f},Q{s*70,6,28,3.13f},Q{s*75,-4,24,4.169f},
                 Q{s*73,-19,19,2.589f},Q{s*71,-24,18,.049f}},.694f,7,27,n,1.087f,true);
        }
    }
    void partingEnds(){
        // Short neighbouring locks rise through June's part. A second
        // line turns beneath the first and runs down the heavier bank.
        V n=unit(Y+Z*.63f),drift=.22f*ends;
        combType=PART;
        lock({Q{34,82,49,1.36f},Q{32,92,58,3.46f},Q{31,95,66,3.15f},
            Q{27,95,77,2.85f},Q{24,90,85,2.59f},Q{20,81,90,2.27f},
            Q{15,69,93,1.3f},four(V{8,54,94}+drift,.061f)},.64f,9,35,n,1.27f);
        lock({Q{27,87,53,2.24f},Q{37,89,62,5.19f},Q{46,84,69,5.27f},
            Q{55,73,68,5.03f},Q{65,55,62,3.38f},Q{72,38,48,2.73f},
            four(V{76,22,39}+drift,.047f)},.63f,12,38,unit(X+Z),1.21f);
        // The thin lock over the brow follows a longer curve than the
        // parting above it. Leave a wedge of forehead clear at the root.
        combType=BANGS;
        lock({Q{26,80,72,.751f},Q{25,77,81,3.13f},Q{18,66,89,3.66f},
             Q{9,52,92,3.84f},Q{-1,41,91,3.21f},Q{-10,34,89,2.62f},
             Q{-15.41f,29.12f,86,1.41f},four(V{-21.61f,25.39f,82}+drift,.033f)},.71f,9,41,Z,.981f);
        lock({Q{27,84,68,.481f},Q{25,77,83,2.14f},Q{18,64,91,2.87f},
             Q{8,50,94,2.41f},Q{-3,39,92,1.52f},Q{-11,30,89,.983f},
             four(V{-20,23.79f,82}+drift,.021f)},.61f,7,41,Z,.769f);
        lock({Q{18,94,73,.91f},Q{12,94,83,3.43f},Q{-4,80,89,5.13f},
             Q{-22,62,92,4.67f},Q{-34,46,86,3.94f},Q{-46,35,75,2.98f},
             Q{-57,26,60,1.64f},four(V{-68,16,43}+drift,.038f)},.618f,12,43,Z,.714f);
        combType=PLAIN;
        // Four long ribs run clear of the sweep from just above
        // the ear and tuck under the softer tie at the back.
        for(int i=0;i<4;i++){
            float t=i/3.f;
            V turn=top*t*.49f;
            lock({Q{-69,22+33*t,28-7*t,.43f},Q{-79+3*t,27+31*t,5,3.36f},
                 Q{-79+8*t,36+31*t,-24,5.34f},Q{-71+11*t,48+29*t,-52,4.83f},
                 Q{-55+14*t,66+23*t,-71,4.61f},Q{-40+11*t,86+16*t,-77,3.671f},
                 four(V{-25+9*t,107+9*t,-67}+turn,.063f)},.461f,8,37,unit(-X+Y*.29f),.783f+.101f*i);
        }
    }
    void crestTips(){
        // The low hook in the middle of Felix's hairline is sheltered
        // by his larger loop, apart from a backwards-facing filament.
        V loose=.21f*ends+.45f*top;
        combType=ROLL;
        lock({Q{-12,67,54,.57f},Q{-8,69,64,5.11f},Q{-2,73,76,6.838f},
             Q{6,78,83,7.337f},Q{16,86,85,7.117f},Q{24,93,78,4.51f},
             four(V{35,99,66}+loose,.286f)},.794f,12,37,unit(Z-Y*.36f),.692f,true);
        lock({Q{-15,69,56,.22f},Q{-14,71,68,3.37f},Q{-11,74,81,3.61f},
             Q{-11,82,89,3.78f},Q{-10,91,92,3.59f},Q{-4,98,92,3.73f},
             Q{5,101,89,2.64f},Q{16,99,86,1.86f},four(V{24,93,83}+loose,.037f)},
             .713f,10,40,unit(Z-X*.36f),.991f,true);
        combType=FLARE;
        // The shorter lock turns sharply back over the temple.
        lock({Q{12,72,63,1.12f},Q{21,77,70,4.32f},Q{32,81,73,5.84f},
             Q{40,79,74,4.51f},Q{45,73,73,3.13f},Q{47,65,71,1.93f},
             four(V{49,56,69}+loose*.87f,1.012f),four(V{50,50,68}+loose,.039f)},
             .732f,12,46,Z,.766f,true,true);
        lock({Q{10,74,66,.53f},Q{21,81,75,1.71f},Q{30,84,78,3.03f},
             Q{39,82,77,2.94f},Q{44,74,75,1.72f},Q{47,66,73,1.121f},
             Q{49,58,70,.72f},four(V{50,49,68}+loose,.033f)},.571f,8,43,Z,1.231f,true,true);
        combType=TUFT;
        lock({Q{-32,74,59,.23f},Q{-50,85,65,5.57f},Q{-67,92,56,5.23f},
             Q{-82,91,44,3.37f},Q{-94,84,33,1.36f},
             four(V{-97,74,31}+loose,.031f)},.641f,9,37,unit(-X+Y+Z),1.367f,true);
        lock({Q{-47,63,47,2.93f},Q{-62,73,58,6.71f},Q{-80,78,42,6.21f},
             Q{-89,71,38,4.23f},Q{-93,60,35,3.64f},Q{-94,51,33,1.93f},
             four(V{-96,46,27}+loose,.057f)},.69f,9,39,unit(-X+Z),.761f,true);
        combType=CREST;
        lock({Q{-6,95,68,.37f},Q{3,112,83,6.2f},Q{26,120,82,7.58f},
            Q{52,114,68,6.51f},Q{71,105,51,5.28f},Q{84,103,31,3.69f},
            Q{94,105,13,1.94f},four(V{96,108,6}+loose,.047f)},
            .684f,12,44,unit(Y+Z),1.121f,true);
        lock({Q{-8,94,67,.66f},Q{11,109,84,4.27f},Q{38,115,79,6.23f},
             Q{61,111,67,6.49f},Q{82,99,49,4.53f},Q{89,96,34,2.23f},
             four(V{93,98,26}+loose,.031f)},.647f,9,44,unit(Y+Z),.881f,true);
    }
    // Turn a few older hairs back into the part. These sections go
    // under the brightest ribbons with just the tips crossing them.
    void foldEnds(){
        combType=BANGS;
        V rake=unit(-X+Z*.718f);
        V loose=ends*.22f;
        lock({Q{-31,83,48,2.11f},Q{-48,77,54,7.2f},Q{-64,64,48,7.12f},
              Q{-74,52,38,6.67f},Q{-79,36,24,5.6f},Q{-79,17,15,4.15f},
              four(V{-75,1,15}+loose,.128f)},.511f,15,42,rake,.947f);
        lock({Q{-43,84,36,1.71f},Q{-57,74,44,5.17f},Q{-68,57,46,6.13f},
              Q{-73,44,39,5.27f},Q{-78,32,28,3.94f},Q{-79,14,22,2.04f},
              four(V{-76,4,18}+loose,.042f)},.541f,11,38,rake,.749f);
        // A few hairs just catch the edge of the window, curling away
        // from the dark strip of hair immediately in front of the ear.
        combType=TIP;
        lock({Q{-60,46,43,.83f},Q{-71,27,33,3.16f},Q{-75,12,29,2.72f},
              Q{-77,-4,21,1.93f},Q{-76,-20,17,1.58f},
              four(V{-69,-35,17}+loose,.691f),four(V{-62,-48,18}+ends*.72f,.027f)},
              .573f,7,37,rake,1.34f);
    }
    void raisedPart(){
        // Three sweeps fan out from the seam above the part. The last
        // one rejoins the fringe, with just a few free tips below it.
        V spring=top*.312f+ends*.11f;
        auto strand=[&](V p,float r){return four(p+spring,r);};
        V up=unit(Z*.51f+Y),low=unit(Z-X*.47f);
        combType=BANGS;
        lock({strand(V{23,94,32},.87f),strand(V{22,99,49},4.71f),
              strand(V{12,102,65},6.61f),strand(V{-8,99,77},8.04f),
              strand(V{-23,84,84},8.57f),strand(V{-41,65,80},7.96f),
              strand(V{-56,49,69},5.24f),strand(V{-62,37,54},2.93f),
              strand(V{-72,17,34},.06f)},.57f,17,54,unit(Y+Z-X*.43f),1.061f,true,true);
        lock({strand(V{25,94,48},2.13f),strand(V{17,97,68},5.43f),
              strand(V{4,91,83},7.74f),strand(V{-9,77,90},7.38f),
              strand(V{-24,54.7f,89},6.77f),strand(V{-39.89f,40,77},4.637f),
              strand(V{-55,30,61},2.56f),strand(V{-63,24,46},.163f)},
              .614f,16,52,Z,1.091f,true,true);
        lock({strand(V{22,94,47},1.63f),strand(V{23,99,66},3.56f),
              strand(V{16.21f,92.21f,77.04f},6.32f),strand(V{7,81,89},6.69f),
              strand(V{-6,63,93},6.64f),strand(V{-18,52,92},4.118f),
              strand(V{-31,41,82},2.31f),strand(V{-47,32,69},.063f)},
              .619f,13,48,Z,.795f,true,true);
        combType=PART;
        lock({strand(V{21,92,42},2.16f),strand(V{26,91,66},4.6f),
              strand(V{22,83,81},4.29f),strand(V{13.79f,74,88.6f},4.672f),
              strand(V{6.39f,60.13f,91.4f},4.79f),strand(V{-6.59f,41.39f,89.34f},4.892f),
              strand(V{-15.71f,32.27f,86.81f},3.088f),four(V{-26.02f,25.41f,81.76f}+spring+ends*.16f,.074f)},
              .586f,14,47,Z,1.136f,true,true);
        combType=PLAIN;
        // Pulled back tightly on each side of the hairpins. The
        // direction of the pulling force alternates with each section.
        V facing=unit(-X+Y*.41f);
        lock({Q{-63,35,32,1.3f},Q{-77,44,23,5.21f},Q{-82,56,11,7.136f},
              Q{-86,66,-4,7.615f},Q{-85,77,-24,6.39f},
              strand(V{-79,90,-39},5.339f),strand(V{-63,106,-62},.093f)},
              .598f,14,42,facing,.947f,true,true);
        lock({Q{-71,22,21,1.63f},Q{-80,30,14,6.33f},Q{-85,43,4,6.85f},
              Q{-88,55,-14,7.68f},Q{-89,65,-29,6.83f},
              strand(V{-84,84,-46},2.82f),strand(V{-72,98,-61},.03f)},
              .691f,13,42,facing,.824f,true,true);
        lock({Q{-66,55,34,1.8f},Q{-72,67,24,5.27f},Q{-74,78,13,5.31f},
              Q{-77,89,0,5.71f},strand(V{-79,96,-17},6.311f),
              strand(V{-70,105,-34},5.102f),strand(V{-57,118,-49},1.22f)},
              .576f,12,43,facing,.892f,true,true);
        lock({Q{-67,66,36,1.08f},Q{-72,82,31,3.71f},Q{-75,94,21,5.43f},
              Q{-74,102,10,5.76f},strand(V{-69,111,-6},5.09f),
              strand(V{-59,119,-26},4.13f),strand(V{-47,126,-44},.19f)},
              .571f,12,41,facing,.971f,true,true);
        lock({strand(V{27,92,50},2.19f),strand(V{22,105,39},5.776f),
              strand(V{7,114,28},7.46f),strand(V{-16,120,14},9.618f),
              strand(V{-31,125,-1},8.31f),strand(V{-45,129,-22},7.32f),
              strand(V{-46,126,-47},2.78f)},.596f,14,41,up,1.181f,true,true);
        lock({strand(V{25,93,50},2.37f),strand(V{13,104,41},4.98f),
              strand(V{-6,111,34},6.748f),strand(V{-26,116,26},6.927f),
              strand(V{-43,120,16},6.82f),strand(V{-56,123,-1},5.63f),
              strand(V{-63,123,-18},3.37f),strand(V{-62,118,-48},.25f)},
              .761f,17,44,up,.869f,true,true);
        lock({strand(V{25,94,49},2.763f),strand(V{8,104,47},6.81f),
              strand(V{-14,108,42},8.74f),strand(V{-35,112,34},7.96f),
              strand(V{-49,115,24},6.77f),strand(V{-62,115,10},6.16f),
              strand(V{-69,112,-11},4.63f),strand(V{-64,112,-39},1.12f)},
              .529f,17,44,unit(Y+low),1.184f,true,true);
        // The nape is a continuous crescent behind the ear. Lay two
        // narrow sections over the undercoat so the edge catches the
        // same blue reflection as the pulled strands above it.
        V shoulder=unit(-X-.67f*Z);
        lock({Q{-62,-20,-25,.08f},Q{-74,-12,-47,6.41f},
              Q{-82,6,-58,8.76f},Q{-84,21,-64,8.19f},
              Q{-86,34,-61,6.32f},Q{-81,53,-57,5.19f},
              strand(V{-72,79,-56},2.78f),strand(V{-61,97,-57},.26f)},
              .641f,10,42,shoulder,1.367f,true,true);
        lock({Q{-58,-7,-27,.93f},Q{-76,1,-42,4.88f},
              Q{-84,13,-52,7.13f},Q{-88,28,-56,6.71f},
              Q{-85,49,-50,5.39f},strand(V{-76,65,-49},3.342f),
              strand(V{-64,87,-43},.129f)},.64f,9,39,shoulder,1.284f,true,true);
        lock({Q{-60,-40,-29,.342f},Q{-68,-33,-41,4.884f},Q{-73,-24,-55,6.19f},
              Q{-78,-11,-67,6.18f},Q{-79,9,-73,4.61f},
              Q{-78,26,-74,3.41f},Q{-68,49,-67,.071f}},
              .635f,9,38,shoulder,.941f,true,true);
        // Narrow curls at the edge of the knot need their own bodies.
        // The root is held under the tie. Each returning end is carried a
        // different distance when a turn draws the loose hair out behind it.
        V air=ends*.61f+top*.8f;
        auto wind=[&](V p,float amount,float r){
            return four(p+top*(1-amount)+air*amount,r);
        };
        combType=TIP;
        lock({wind(V{-57,114,-52},0,1.2f),wind(V{-77,103,-57},.14f,1.32f),
              wind(V{-89,84,-56},.43f,1.411f),wind(V{-105,75,-56},.73f,.934f),
              wind(V{-119,74,-51},.92f,.44f),wind(V{-130,79,-47},1,.027f)},
              .69f,5,42,-X,.93f,true,true);
        lock({wind(V{-62,106,-52},0,.16f),wind(V{-72,90,-53},.18f,2.136f),
              wind(V{-82,73,-55},.41f,1.694f),wind(V{-95,60,-58},.63f,1.281f),
              wind(V{-107,45,-58},.812f,.813f),wind(V{-117,29,-53},1,.027f)},
              .86f,7,43,unit(Z-X),.972f,true,true);
        lock({wind(V{-67,96,-65},0,.471f),wind(V{-82,77,-59},.124f,1.16f),
              wind(V{-84,57,-52},.29f,1.48f),wind(V{-90,39,-54},.51f,1.19f),
              wind(V{-103,23,-56},.84f,.644f),wind(V{-115,7,-51},1,.036f)},
              .74f,6,46,unit(Z-X),.892f,true,true);
        // Two distinct S bends between the lobe and the back of the
        // neck, with the shorter wisp curving away from the longer.
        V fall=ends*.93f;
        lock({Q{-73,45,-36,.41f},Q{-82,30,-43,1.78f},Q{-84,13,-44,1.81f},
              Q{-80,-5,-45,1.11f},four(V{-76,-21,-46}+fall*.36f,.962f),
              four(V{-72,-41,-45}+fall*.636f,.813f),four(V{-67,-59,-38}+fall*.92f,.471f),
              four(V{-67,-72,-33}+fall,.03f)},.84f,7,47,-X,.936f,true,true);
        lock({Q{-64,21,-54,.771f},Q{-77,2,-48,1.13f},Q{-87,-11,-47,1.164f},
              four(V{-95,-25,-44}+fall*.427f,1.19f),four(V{-94,-41,-41}+fall*.738f,.837f),
              four(V{-86,-54,-41}+fall,.038f)},.741f,5,44,unit(Z-X),.871f,true,true);
        combType=PLAIN;
        // A small open loop takes the window light just over the pins.
        g.curve({Q{-68,91,7,.08f},Q{-76,97,1,.49f},Q{-79,104,-7,.471f},
                 Q{-75,107,-14,.382f},Q{-70,103,-19,.34f},Q{-72,93,-23,.081f}},
                 Paint(0x594742,HAIR,.493f),36,6);
    }
    void floatingCurls(){
        // Two fine splits skim the temple, lifted just clear of
        // the darker roots. Their inner arc is almost edge-on in profile.
        // Follow each rib with a loose group of fine guard hairs. Interpolate
        // the motion of the quiff outwards from the root.
        Dice curl{236179};
        auto section=[&](const vector<Q>& arc,V normal,float gain,int count,float lag,bool free){
            int n=highDetail?35:23;
            auto point=[&](float t){
                auto p=spline(arc,t);
                float drift=free?sq(t):sq(sinf(pi*t));
                p.xyz+=lag*drift*(.77f*top+.23f*ends);
                p.w=std::max(.019f,p.w);
                return p;
            };
            float phase=19*64+curl.range(4.f,28.f);
            g.tube(n,11,point,Paint(rgb(0x413128)*gain,HAIR,.451f),normal,.731f,phase);
            for(int j=0;j<count;j++){
                float turn=curl.range(-.643f,.47f);
                float angle=curl.range(0,tau),radius=curl.range(.94f,1.22f);
                float width=curl.range(.071f,.184f);
                float tip=free?curl.range(.836f,1.023f):1.f;
                float shade=curl.range(.71f,1.213f);
                auto tint=Paint(rgb(j%7==0?0x826d5b:0x574137)*(shade*gain),HAIR,.494f);
                g.tube(n,3,[&](float t){
                    float u=std::min(1.f,t*tip);
                    Q p=point(u);
                    V direction=unit(point(std::min(1.f,u+.008f)).xyz-point(std::max(0.f,u-.008f)).xyz);
                    V b=unit(cross(direction,normal)),a=cross(b,direction);
                    float q=angle+turn*u;
                    float fan=radius*(p.w+.372f*sinf(pi*u));
                    V pos=p.xyz+fan*(a*.73f*cosf(q)+b*sinf(q));
                    return four(pos,width*(.144f+.856f*ss(.01f,.227f,t))*ss(1.084f,.671f,t)+.009f);
                },tint,normal,.844f,phase+.006f*j);
            }
        };
        // The small hook projects over the darker left parting.
        section({Q{-46,75,42,.4f},Q{-52,85,52,2.336f},Q{-61,91,42,3.77f},
                 Q{-70,97.21f,30,2.736f},Q{-82.6f,99.33f,19.4f,2.09f},
                 Q{-91,95.66f,15.1f,1.01f},Q{-95,86.91f,13.86f,.041f}},Z,1.227f,13,1.41f,true);
        section({Q{-49,80,37,.24f},Q{-59,92,46,1.83f},
                 Q{-71,98.41f,28,1.45f},Q{-82,99,17,1.21f},
                 Q{-89,96,15,.037f}},Z,.961f,8,1.29f,true);
        // A narrow opening between two loops above the brow.
        section({Q{-48,89,34,.29f},Q{-55,101,32,2.52f},Q{-60.51f,108,30,2.16f},
                 Q{-61.3f,117,31,.97f},Q{-55,125,32,.631f},Q{-46,129.17f,35,.289f},
                 Q{-39,128,42,.235f},Q{-32,122,53,.228f},Q{-26,108,51,.051f}},
                 Z,1.16f,9,1.34f,false);
        // The light skims two nested bends. Their tips return into
        // the hollow instead of ending at the front of the brow.
        section({Q{-8,75,76,.18f},Q{-10,84,85,.87f},Q{-7,92,87.72f,.69f},
                 Q{2,97,88.17f,.77f},Q{10,98,88.42f,.81f},Q{19,94,87.16f,.73f},
                 Q{26,85,83.11f,.51f},Q{29,77,71,.033f}},Z,1.18f,9,.29f,false);
        section({Q{24,80,71,.06f},Q{32,86,77.96f,.771f},Q{39,87,78.12f,.961f},
                 Q{45,83,77.22f,.718f},Q{49,76,73,.326f},Q{51,64,67,.041f}},
                 Z,1.091f,8,.23f,false);
    }
    void outerWave(){
        // The high sweep folds back upon itself. Broader underneath
        // and narrow on top, it breaks into two returning sections over
        // the left temple. The last few millimetres flex with a turn.
        auto end=[&](V p,float r){return four(p+top*.56f+ends*.196f,r);};
        V front=unit(Z+Y*.517f),left=unit(Z-X*.684f);
        combType=TUFT;
        lock({Q{-39,68,52,1.7f},Q{-47,74,68,7.917f},Q{-56,87,73,8.38f},
              Q{-59,99,68,7.02f},Q{-55,109,59,4.31f},Q{-46,116,54,2.85f},
              end(V{-30,118,53},.041f)},.776f,13,38,left,1.023f,true,true);
        lock({Q{-31,66,59,.826f},Q{-37,73,76,7.42f},Q{-40,87,84,9.16f},
              Q{-37,99,86,10.31f},Q{-27,109,80,9.781f},Q{-12,114,73,7.48f},
              Q{9,115,59,4.67f},end(V{22,114,49},.073f)},.687f,15,48,front,1.14f,true,true);
        lock({Q{-18,67,64,1.83f},Q{-24,72,81,8.41f},Q{-27,85,88,10.52f},
              Q{-24,102,88,11.32f},Q{-15,113,81,9.361f},Q{0,119,76,7.93f},
              Q{16,119,65,6.128f},end(V{39,116,61},.113f)},.734f,15,49,front,1.048f,true,true);
        lock({Q{-16,73,76,.13f},Q{-18,80,86,4.336f},Q{-16,92,91,5.69f},
              Q{-8,101,92,5.971f},Q{6,106,87,5.142f},Q{20,104,83,4.247f},
              Q{29,99,77,2.036f},end(V{33,93,70},.032f)},.574f,12,44,Z,.971f,true,true);
        lock({Q{-36,65,46,1.74f},Q{-48,75,66,7.38f},Q{-66,81,64,8.82f},
              Q{-84,78,53,7.136f},Q{-93,69,43,4.78f},end(V{-97,60,38},1.16f),
              end(V{-98,55,31},.037f)},.59f,14,39,unit(Y+Z),1.31f,true,true);
        lock({Q{-42,70,58,.431f},Q{-57,84,67,4.51f},Q{-74,91,59,5.13f},
              Q{-86,92,52,3.087f},end(V{-96,88,44},1.638f),
              end(V{-102,81,40},.058f)},.629f,9,37,unit(-X+Y),1.191f,true,true);
        combType=CREST;
        lock({Q{-18,94,68,.49f},Q{-7,104,84,6.48f},Q{8,112,88,9.871f},
              Q{29,114,82,10.662f},Q{53,108,69,8.187f},Q{72,102,56,6.37f},
              Q{81,101,45,4.38f},end(V{90,106,40},2.33f),end(V{93,112,37},.087f)},
              .684f,15,49,front,.844f,true,true);
        lock({Q{5,98,70,.39f},Q{16,108,83,3.08f},Q{36,110,81,4.39f},
              Q{48,108,75,5.117f},Q{65,104,65,4.33f},Q{78,104,54,3.28f},
              end(V{86,107,47},1.074f),end(V{88,112,39},.042f)},.653f,11,46,front,1.21f,true,true);
        lock({Q{22,99,57,.331f},Q{36,110,73,6.33f},Q{53,114,64,7.017f},
              Q{69,111,52,6.181f},Q{81,107,29,3.16f},end(V{94,110,20},1.418f),
              end(V{97,115,14},.056f)},.67f,11,39,Y,.829f,true,true);
        combType=FLARE;
        lock({Q{13,75,68,1.893f},Q{22,86,81,6.364f},Q{36,95,84,7.02f},
              Q{48,96,79,7.29f},Q{62,90,71,8.18f},Q{74,81,59,8.68f},
              Q{87,76,52,5.071f},end(V{94,76,43},2.81f),end(V{99,79,40},.057f)},
              .636f,15,46,unit(Z+X*.413f),.872f,true,true);
        lock({Q{22,76,66,1.743f},Q{30,84,77,4.831f},Q{42,85,78,5.36f},
              Q{51,80,76,6.228f},Q{60,72,69,5.56f},Q{67,64,61,3.587f},
              end(V{75,59,52},1.78f),end(V{81,58,45},.037f)},
              .683f,14,47,Z,.981f,true,true);
        Dice fibre{0x27b27};
        // Two independent arcs cross the crest. The narrow upper tip
        // rides the swing of the longer wave. The lower one folds back
        // below it, shading the parting as he looks down.
        V rise=unit(Y+Z*.72f);
        lock({Q{-22,78,74,.73f},Q{-28,87,83,6.34f},Q{-26,98,81,7.31f},
              Q{-20,109,71,8.67f},Q{-13,119,59,8.317f},
              Q{-2,124,44,8.31f},Q{12,125,26,7.419f},
              Q{24,125,10,4.118f},end(V{34,124,1},2.5f),end(V{44,120,-9},.068f)},   // the tip lies down with the crest: pointing up it was a thorn
              .764f,13,55,rise,1.13f,true,true);
        lock({Q{-14,76,70,1.45f},Q{-20,85,84,5.43f},Q{-17,100,85,7.68f},
              Q{-7,110,76,8.74f},Q{8,116,63,9.372f},Q{26,116,48,8.71f},
              Q{42,111,35,8.211f},Q{61,105,23,7.633f},end(V{78,102,14},4.23f),
              end(V{85,109,7},.047f)},.796f,14,58,rise,1.088f,true,true);
        lock({Q{23,110,42,.43f},Q{36,116,33,6.14f},Q{51,118,20,7.016f},
              Q{63,113,6,6.48f},Q{71,109,-7,4.73f},end(V{77,107,-18},3.42f),
              end(V{83,112,-31},.067f)},.713f,11,41,unit(Y+X*.481f),1.18f,true,true);
        // A smooth, uninterrupted roll above the short return curl.
        lock({Q{-35,68,51,.77f},Q{-37,79,65,5.14f},Q{-38,89,65,7.63f},
              Q{-37,104,58,8.17f},Q{-30,116,49,7.762f},
              Q{-22,122,39,6.52f},end(V{-10,126,29},4.872f),end(V{7,124,16},.133f)},
              .696f,12,44,unit(Z+Y-X*.61f),1.09f,true,true);
        // Catch the key on a handful of fibres lifted from the part,
        // then let the light run out at their tips.
        for(int j=0;j<6;j++){
            float a=fibre.sym(),b=fibre.sym();
            auto pigment=Paint(rgb(0x57483b)*fibre.range(.73f,1.29f),HAIR,.497f);
            float r=fibre.range(.091f,.19f);
            g.curve({Q{-30,97,67,.041f},Q{-26+a,115,59,r},
                     Q{-15+1.46f*a,124+1.79f*b,49,r},Q{-4+3.9f*a,128.11f+2.26f*b,36,r*.82f},
                     end(V{5+3.24f*a,131+3.68f*b,25+4*a},r*.564f),
                     end(V{14+4.1f*a,132+5.97f*b,14+3.1f*a},r*.294f),
                     end(V{22+6.1f*a,129+7.14f*b,6+5*b},.021f)},
                     pigment,34,4);
            g.curve({Q{-42,77,61,.03f},Q{-52+a,91,57,r},
                     Q{-55+a,109+b,50+a,r},Q{-49,121+b,43+a,r*.97f},
                     Q{-35,126+b,37+a,r*.882f},Q{-23,119,29,.04f}},pigment,39,4);
        }
        // The reflected arc is a bundle turned almost back upon
        // itself. Its roots and tips tuck under the brow wave, leaving
        // a shallow hollow in the middle of the roll.
        combType=ROLL;
        lock({Q{-4,71,62,.193f},Q{-8,76,78,2.67f},Q{-9,85.5f,82.11f,4.34f},
              Q{-3,93,82.61f,4.72f},Q{5.41f,96.52f,83,4.53f},Q{13.87f,96.41f,83.47f,4.21f},
              Q{21.41f,92,82.46f,3.724f},Q{26.49f,84,81.79f,2.487f},end(V{29,77,75},.17f)},
              .731f,14,51,Z,.967f,true,true);
        lock({Q{-2,76,76,.145f},Q{-6,81,82,2.31f},Q{-4,89,82,3.21f},
              Q{4,94,82.7f,3.72f},Q{13,93,83.21f,4.31f},Q{19,89,82.59f,3.46f},
              end(V{27,84,77},.11f)},.761f,11,41,Z,.746f,true,true);
        lock({Q{18,73,60,.25f},Q{25,80,71,2.76f},Q{32,85,74,3.97f},
              Q{39,86,75,4.88f},Q{45,82,74,4.1f},Q{49,76,72,3.75f},
              end(V{51,68,68},1.83f),end(V{50,60,64},.17f)},
              .847f,13,44,unit(Z+X*.23f),1.147f,true,true);
        lock({Q{16,85,65,.13f},Q{24,93,73,3.139f},Q{37,96,75,5.118f},
              Q{48,95,74,5.34f},Q{58,90,69,4.232f},end(V{65,82,58},.073f)},
              .692f,12,43,Z,.936f,true,true);
        // Two waves break away on the other side of the part, one at
        // the temple and a higher, thinner loop lit from the window.
        lock({Q{-41,66,35,.481f},Q{-57,78,39,4.76f},Q{-70,87,37,6.04f},
              Q{-77,89,25,5.48f},Q{-83,85,15,4.529f},Q{-87,78,9,3.95f},
              end(V{-86,65,8},2.11f),end(V{-92,55,8},.089f)},
              .73f,12,43,unit(Y+Z-X),1.11f,true,true);
        lock({Q{-44,75,46,.33f},Q{-61,85,42,1.772f},Q{-73,90,27,2.19f},
              Q{-82,90,15,2.08f},Q{-89,87,8,1.53f},end(V{-94,83,4},.659f),
              end(V{-96,77,2},.057f)},.672f,9,41,unit(Y+Z),1.43f,true,true);
        lock({Q{-43,85,34,.191f},Q{-54,93,35,3.686f},Q{-58,105,33,3.783f},
              Q{-57,114,25,3.012f},Q{-51,122,20,1.91f},end(V{-42,125,22},1.18f),
              end(V{-32,121,17},.043f)},.71f,10,46,unit(-X+Z),1.09f,true,true);
        // The finest strands leave the silhouette under their own
        // tangent and meet the crown again as they lose stiffness.
        for(int i=0;i<9;i++){
            float a=fibre.sym(),b=fibre.sym(),r=fibre.range(.071f,.189f);
            g.curve({Q{-44,87,48,.053f},Q{-54+a,95,55,r*.891f},
                     Q{-51+a,109+b,51,r},Q{-41,118+1.6f*b,52+a,r*.861f},
                     Q{-29,118,47,.031f}},Paint(0x756052,HAIR,.494f),39,5);
        }
    }
    void partRoots(){
        // Roots turn outwards along the scalp before meeting the wave.
        V guide=unit(Z-Y*.37f);
        combType=ROLL;
        lock({Q{-27,70,42,.71f},Q{-22,68,54,4.21f},Q{-13,67,64,4.39f},
              Q{-6,69,72,4.61f},Q{2,72,74,4.49f},Q{12,75,72,4.05f},Q{23,77,67,.21f}},
              .662f,9,39,guide,.641f,true);
        lock({Q{-9,70,57,.32f},Q{-5,69,68,3.73f},Q{2,71,74,4.03f},
             Q{11,75,76,3.77f},Q{19,77,76,3.76f},Q{31,77,76,2.69f},
             Q{39,73,68,.39f}},.716f,9,38,guide,.691f,true);
        combType=TUFT;
        for(float s:{-1.f,1.f}){
            V rake=unit(Z+X*s*.844f);
            lock({Q{s*41,64,47,1.21f},Q{s*55,57,46,6.97f},Q{s*64,42,39,7.34f},
                 Q{s*71,32,30,6.47f},Q{s*77,25,16,4.08f},
                 Q{s*79,19,4,2.39f},Q{s*76,14,-6,.027f}},.518f,11,39,rake,.789f,true);
            lock({Q{s*61,49,32,1.37f},Q{s*67,39,37,4.31f},Q{s*73,28,29,4.83f},
                 Q{s*76,21,25,4.17f},Q{s*77,16,18,3.29f},Q{s*75,12,9,.018f}},
                 .474f,9,37,rake,.877f,true);
        }
    }
    void build(){
        const auto* style=h.detail?h.detail->style:nullptr;
        followers.nodes=nullptr;
        station=0;lockIndex=0;
        looseSince=g.v.size();
        if(style&&!style->roots.empty()){
            if(style->roots.size()!=HairField::count)throw std::runtime_error("Invalid hair field");
            followers.nodes=style->roots.data();
        }
        size_t first=g.v.size();
        assemble();
        if(h.kid)for(size_t j=first;j<g.v.size();j++){
            auto& strand=g.v[j];
            if(int(strand.p.w)==HAIR)strand.uv.x+=64*25;
        }
        if(style&&station!=style->offsets.size())throw std::runtime_error("Unused hair stations");
        followers.gather(g,looseSince);
    }
    void assemble(){
        if(h.elder){crop();return;}
        if(h.who==JUNE){upsweep();sideRolls();}else roots();
        if constexpr(highDetail)nape();
        if(h.man){
            clipped();
            waves();
            combType=PLAIN;
            hairline();
            if constexpr(highDetail)babyHair();
            temples();curls();returnCurl();browWave();crestTips();partRoots();outerWave();floatingCurls();
        }
        else{
            if(h.kid)sweep();
            if(h.kid){
                for(float s:{-1.f,1.f}){
                    V center={s*74,81,-38};
                    V side=unit(V{s,.85f,-.17f});
                    g.oval(center-side*19,{29,28,27},Paint(0xe46652,JERSEY),28,16);
                    knot(center+side*7,37);
                    // A few soft strands in front of the ear, each with its own length. They taper and lie on the cheek.
                    static constexpr float strand[][4]={{0,8,4.6f,-31},{5.2f,3,3.7f,-20},{-4.6f,6,3.4f,-24},{2.4f,-3,2.7f,-38},{-1.8f,1,2.4f,-14}};
                    for(auto& t:strand){
                        float z=t[0],low=t[3],r=t[2];
                        lock({Q{s*62,50+t[1]*.4f,41+z*.5f,r*.9f},Q{s*74.6f,22+t[1],33+z,r},Q{s*77.6f,mix(22.f,low,.52f),28+z,r*.78f},
                            Q{s*75.4f,mix(22.f,low,.82f),29+z*1.2f,r*.42f},Q{s*(74.4f+.05f*z)+sway*.7f,low,32+z*1.5f,.05f}},.62f,5,26,unit(s*X+Z*.6f));
                    }
                }
                // The short fringe follows the two ties. Offset the
                // sections at the parting so the ends don't make a row
                // of identical scallops. Finer strands slip past them.
                Dice brushing{63819};
                for(int i=0;i<13;i++){
                    float a=(i-6)/6.f;
                    float part=ss(-.43f,-.21f,a)*2-1;
                    float end=34.5f+6.83f*sq(a)+brushing.sym()*2.3f+
                              4.14f*bell((a+.33f)/.15f)-2.7f*bell((a-.15f)/.28f);
                    float roll=6.3f*part+brushing.sym()*2.88f;
                    V tip=V{54*a+roll*.66f,end,82-24*sq(a)+brushing.sym()*.87f}+ends*.26f;
                    V turn={53*a-roll*.36f,end+17.1f+brushing.sym()*3,78-20*sq(a)};
                    V knot={a*35.7f,77+2.72f*part,57};
                    float width=brushing.range(6.93f,9.341f);
                    V curl=tip+V{2.76f*part,-3.14f,1.41f}+ends*.22f;
                    // Every section parts into finer ends of uneven length, so that no tip is blunt.
                    lock({Q{a*23-3,91,36,5},four(knot,width*1.24f),four(turn,width),
                          four(mix(turn,tip,.62f),width*.70f),four(tip+V{0,1.5f,0},.10f)},.492f,12,31,Z);
                    for(int k=0;k<4;k++){
                        float lane=(k-1.5f)*.52f+brushing.sym()*.12f,low=brushing.range(-4.6f,2.4f),thin=brushing.range(.27f,.40f);
                        V across=X*(width*lane);
                        lock({four(mix(knot,turn,.45f)+across*.7f,width*.30f),four(turn+across*.86f+Z*.5f,width*(thin+.08f)),
                              four(mix(turn,tip,.68f)+across+Z*.7f,width*thin*.72f),
                              four(curl+across*1.04f+V{0,low+3.4f,.4f},width*thin*.30f),
                              four(curl+across*1.08f+V{1.1f*part,low-1.6f,.2f},.04f)},.72f,5,27,Z);
                    }
                    if constexpr(highDetail)for(int j=0;j<7;j++){
                        float spread=brushing.sym(),dy=brushing.range(-7,4);
                        V fall=curl+V{width*spread,dy,brushing.range(-.43f,2.36f)}+ends*.23f;
                        g.curve({four(knot,.419f),four(turn+V{width*spread,2,3.65f},.267f),
                                four(tip+V{width*spread,-.14f,1.64f},.177f),
                                four(fall+X*(part*1.91f),.028f)},
                                pigment(brushing.range(.65f,1.64f)),19,4,Z);
                    }
                }
                for(int j=0;j<2;j++){
                    V p={56.6f+j*2,52.3f-j*7,68.5f-j*2};      // on top of the finest hairs
                    Scope pin(g,Frame::look(p,unit(V{.711f,.13f,.698f})).turn(Z,j?.371f:.21f));
                    Craft kit(g);
                    kit.box({7,0,0},{22.1f,5.1f,3.4f},1.65f,kit.brass,3);
                    kit.box({7,.06f,1.53f},{20.4f,4.33f,2.13f},1.03f,
                            Paint(j?0x37a6ae:0xea7853,GLAZE,.233f),2);
                    kit.stud({-.11f,0,2.31f},1.21f,.54f,kit.brass,9);
                }
                return;
            }else{
                combType=LOOP;
                chignon();
            }
            combType=BANGS;
            fringe();

            wisps();
            combType=PLAIN;
            temples();looseTurns();gather();foldBack();
            combType=BANGS;
            templePart();
            combType=PLAIN;
            underComb();templeRidges();earTendrils();highPart();partingEnds();foldEnds();
            if(h.who==JUNE){raisedPart();pins();}
        }
    }
};
} // namespace jf
