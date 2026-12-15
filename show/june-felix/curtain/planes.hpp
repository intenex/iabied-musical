#pragma once
#include "pavement.hpp"

namespace jf::curtain {
// A street plane grown from one trunk. Every branch has a parent on the
// curve above it. Curved, lobed leaf blades and petioles share the same
// wind field as the shoots, in both the beauty and the sun passes.
struct PlaneTree : Craft {
    using Craft::Craft;
    Paint grate{0x423d37,STEEL,.708f},soil{0x3a2d23,MATTE,.93f},
          oakum{0x726451,WOOD,.767f},bud{0x63513a,MATTE,.72f},
          brasswork{0xbc814b,BRASS,.558f};
    Dice random{921};
    bool distant=false;
    float height=9683,width=2481,season=.4f;

    void surround(){
        // Four bolted iron plates with a ring of ventilation slots.
        box({0,8,0},{1149,16,1149},6,grate,2);
        box({0,17,0},{1116,5,1116},2,soil);
        for(int k=0;k<4;k++){
            Scope quarter(g,Frame{}.turn(Y,k*pi*.5f));
            for(float x:{-544.f,-255.f,0.f,255.f,544.f})
                cylinder({x,23,541},9,7,brasswork,6,1);
            for(float z:{517.f,552.f}){
                box({0,21,z},{1112,9,14},2,grate.tint(1.36f));
            }
            for(int j=-14;j<=14;j++){
                float x=j*36.f;
                float start=std::max(root(sq(276)-x*x),fabsf(x)+5);
                float depth=536-start;
                box({x,22,536-depth*.5f},{15,10,depth},2.75f,grate);
            }
        }
        cylinder({0,19,0},287,7,soil,47);
        for(float r:{268.f,281.f,416.f,481.f})band(Y*24,r,6,grate.tint(1.16f),57,6);
        for(int j=0;j<59;j++){
            float a=random()*tau;
            g.oval(V{sinf(a),0,cosf(a)}*random.range(163,260)+30*Y,
                   V{16,7,11}*random.range(.47f,1.4f),oakum.tint(random.range(.63f,.965f)),7,4);
        }
    }
    struct Branch {
        V a,b,c,d;
        float base,tip;
        V point(float u)const{
            V p=mix(mix(a,b,u),mix(b,c,u),u);
            V q=mix(mix(b,c,u),mix(c,d,u),u);
            return mix(p,q,u);
        }
        V axis(float u)const{
            return unit(mix(mix(b-a,c-b,u),mix(c-b,d-c,u),u));
        }
    };
    void limb(const Branch& b,int n,int sides,bool leader=false){
        V guide=fabsf(dot(b.axis(0),Z))>.881f?X:Z;
        size_t start=g.v.size();
        float k=random.range(.917f,1.21f);
        g.tube(n,sides,[&](float u){
            float weight=mix(b.base,b.tip,u);
            float swell=1+.083f*bell((u-.047f)/.108f)+.048f*bell((u-.369f)/.077f);
            if(leader)swell+=.38f*bell(u/.072f);
            return four(b.point(u),weight*swell);
        },b.base>14?oakum.tint(k):bud.tint(k),guide,.931f);
        for(size_t i=start;i<g.v.size();++i){
            auto& v=g.v[i];
            float span=v.uv.z,rad=v.uv.w,tauU=tau*v.uv.x;
            float f=6*tauU+.0022f*span;
            float knot=.053f*cosf(f)+.029f*cosf(9*tauU-.0083f*span)+.041f*sinf(3*tauU+.0014f*span);
            v.p.xyz+=v.n.xyz*rad*knot;
            v.uv=Q{tauU*rad,span,rad,0};
            v.c.w=-12;
        }
    }
    // Mesh vertices are placed around the central vein. Fold both halves
    // up independently, droop towards the point, leave small irregular
    // notches between each of the five lobes. No cutout textures.
    void leaf(V stem,V axis,V normal,float scale,Paint dye){
        V x=unit(cross(axis,normal),X),y=unit(cross(x,axis),Y);
        float lift=random.range(.049f,.338f);
        float roll=random.sym()*.136f;
        float arc=random.range(-.143f,.242f);
        float reach=random.range(.112f,.294f);
        constexpr P outline[]={{0,0},{-.27f,.037f},{-.31f,.156f},{-.512f,.192f},
            {-.384f,.368f},{-.269f,.411f},{-.439f,.722f},{-.218f,.64f},
            {-.14f,.548f},{0,1},{.121f,.581f},{.208f,.649f},{.435f,.762f},
            {.29f,.412f},{.413f,.381f},{.514f,.181f},{.321f,.159f},{.263f,.063f}};
        constexpr P simple[]={{0,0},{-.479f,.116f},{-.264f,.36f},{-.432f,.719f},
            {-.17f,.519f},{0,1},{.165f,.54f},{.446f,.766f},{.275f,.394f},{.51f,.187f}};
        uint32_t base=uint32_t(g.v.size());
        int count=distant?10:18;
        auto add=[&](float s,float t,float light){
            float h=lift*fabsf(s)+roll*s+arc*t*(1-t)-.154f*t*t;
            V p=stem+scale*(x*s+y*h+axis*(t+reach));
            V n=unit(y-x*(s*2*lift+roll)-axis*(arc*(1-2*t)-.308f*t));
            g.v.emplace_back(g.f.at(p),dye.tint(light),Q{s,t,scale,reach},g.f.normal(n));
            g.v.back().c.w=-11;
        };
        add(0,.391f,1);
        for(int j=0;j<count;j++){
            P uv=distant?simple[j]:outline[j];
            add(uv.x,uv.y,.818f+.319f*uv.y);
            g.tri.insert(g.tri.end(),{base,base+1+j,base+1+(j+1)%count});
        }
        for(float s:{-1.f,1.f}){
            g.v.emplace_back(g.f.at(stem+x*(1.443f*s)),dye.tint(.641f),Q{.009f*s,-reach,scale,reach},g.f.normal(y));
            g.v.back().c.w=-11;
        }
        g.quad(base+count+1,base+2,base+count,base+count+2);
    }
    void shoot(V base,V end,float color){
        V towards=unit(end-base);
        V axis=unit(towards+.193f*Y);
        V q=unit(cross(axis,X),Z),r=cross(q,axis);
        V curve=q*random.sym()*64;
        Branch b={base,base+(end-base)*.44f+curve,end-towards*62+curve,end,6.7f,1.68f};
        limb(b,3,4);
        float start=random()*tau;
        int leaves=distant?11:14;
        for(int j=0;j<leaves;j++){
            float u=(j+.88f)/leaves;
            float az=start+2.3999632f*j+random.sym()*.27f;
            V out=sinf(az)*q+cosf(az)*r;
            V growth=unit(out+towards*(.32f+.744f*u)+Y*random.range(-.95f,.221f));
            V up=Y+V{random.sym(),random.sym()*.79f,random.sym()}*.62f;
            float warmth=sat(color+random.sym()*.221f+.204f*(u-.51f));
            V chlorophyll=mix(rgb(0x51673b),rgb(0x9f9b39),ss(0,.632f,warmth));
            V autumn=mix(rgb(0xc2a13d),rgb(0xc05b29),ss(.629f,1,warmth));
            V paint=mix(chlorophyll,autumn,ss(.39f,.79f,warmth));
            float area=random.range(129.f,214.f)*(distant?1.15f:1);
            leaf(b.point(u),growth,up,area,Paint(paint,LEAF,.54f).tint(random.range(.817f,1.154f)));
        }
    }
    void twig(const Branch& parent,float t,V target,float hue){
        V root=parent.point(t);
        V link=target-root;
        V bend=unit(cross(link,Y),Z)*(127*random.sym());
        Branch b={root,root+.13f*link+Y*73+bend,target-.266f*link+bend-Y*57,target,17,4.8f};
        limb(b,6,5);
        int count=distant?4:5;
        for(int i=0;i<count;i++){
            float u=(i+1.f)/count;
            float a=i*2.39996f+.79f;
            V p=b.point(u),dir=unit(.64f*b.axis(u)+V{sinf(a),random.range(.043f,1.3f),cosf(a)});
            shoot(p,p+dir*random.range(311,594),hue+random.sym()*.104f);
        }
    }
    void fan(const Branch& parent,float t,V tip,float color){
        V p=parent.point(t);
        V link=tip-p;
        V dir=unit(link);
        V b=unit(cross(dir,Y),X)*random.range(-302,315);
        Branch fork={p,p+.441f*link+b+Y*144,tip-.36f*link+b-Y*204,tip,34,9};
        limb(fork,10,6);
        int count=distant?3:4;
        float spin=random()*tau;
        for(int j=0;j<count;j++){
            float u=.292f+.708f*(j+1)/count;
            float a=j*2.4f+spin;
            V shoot=unit(V{sinf(a),random.range(.05f,.91f),cosf(a)}+.68f*fork.axis(u));
            V end=fork.point(u)+shoot*random.range(545,1093);
            twig(fork,u,end,color+random.sym()*.133f);
        }
    }
    void crown(const Branch& trunk,float t,int tier){
        V p=trunk.point(t);
        float theta=2.39996f*tier+random.sym()*.338f;
        V dir={sinf(theta),0,cosf(theta)};
        float radius=width*(1-.83f*sq(t))*random.range(.711,1.1);
        V end=p+dir*radius+Y*(height*random.range(.076,.202));
        V shift=cross(Y,dir)*random.range(-488,342);
        Branch b={p,p+dir*173+Y*937+shift,end-dir*514-Y*338+shift,end,94-43*t,17};
        limb(b,19,distant?7:11);
        float hue=season+random.sym()*.287f;
        int count=distant?4:5;
        for(int j=0;j<count;j++){
            float u=.199f+(j+1)*(.801f/count);
            float a=theta+random.range(.4,1.471f)*(j%2?1:-1);
            V out=unit(V{sinf(a),random.range(.34,1.741),cosf(a)}+.411f*b.axis(u));
            V tip=b.point(u)+out*random.range(691,1450);
            fan(b,u,tip,hue+random.sym()*.084f+.232f*u);
        }
    }
    // Accumulate optical depth from the actual leaf area, then sweep
    // the upper hemisphere through the crown. Penumbrae from the sun
    // are separate. This gives the lower boughs a cooler green fill.
    void skylight(V foot,size_t first,size_t index){
        constexpr int w=63,h=92;
        constexpr float cell=144;
        vector<float> leaves(w*w*h),transmission(w*w*h,1);
        auto grid=[&](V p){
            return simd_clamp((p-foot)/cell+V{31,0,31},vec(1),V{w-2,h-2,w-2});
        };
        auto address=[&](V p){return int(p.x)+w*(int(p.z)+w*int(p.y));};
        for(size_t k=index;k<g.tri.size();k+=3){
            const auto& a=g.v[g.tri[k]];
            if(a.c.w!=-11)continue;
            V b=g.v[g.tri[k+1]].p.xyz,c=g.v[g.tri[k+2]].p.xyz;
            float area=.5f*len(cross(b-a.p.xyz,c-a.p.xyz));
            int i=address(grid((a.p.xyz+b+c)/3));
            leaves[i]+=area/(cell*cell);
        }
        for(int y=h-1;y>=1;y--){
            for(int z=1;z<w-1;z++)for(int x=1;x<w-1;x++){
                int i=x+w*(z+w*y);
                transmission[i]*=expf(-.719f*leaves[i]);
            }
            for(int z=1;z<w-1;z++)for(int x=1;x<w-1;x++){
                int i=x+w*(z+w*y);
                float sum=0;
                for(int j:{-w,0,w})sum+=transmission[i+j-1]+transmission[i+j+1]+transmission[i+j];
                transmission[i-w*w]=.55f*transmission[i]+sum*.05f;
            }
        }
        for(size_t k=first;k<g.v.size();k++){
            auto& v=g.v[k];
            V p=grid(v.p.xyz);
            int i=address(p);
            V d=p-V{floorf(p.x),floorf(p.y),floorf(p.z)};
            auto level=[&](int j){
                auto column=[&](int n){return mix(transmission[n],transmission[n+1],d.x);};
                return mix(column(j),column(j+w),d.z);
            };
            v.uv.w=mix(level(i),level(i+w*w),d.y);
        }
    }
    void build(V foot,float tall,float spread,float turn,float warmth,uint32_t seed,bool far=false){
        Scope place(g,Frame{foot}.turn(Y,turn));
        random.state=seed;height=tall;width=spread;season=warmth;distant=far;
        surround();
        size_t first=g.v.size(),index=g.tri.size();
        Branch trunk={{0,21,0},{-121,tall*.324f,77},{316,tall*.339f,-72},{-261,tall*.726f,174},
                      tall*.0176f,61};
        limb(trunk,49,27,true);
        for(int i=0;i<9;i++){
            float a=tau*i/9;
            V out={sinf(a),0,cosf(a)};
            limb({Y*38+out*276,Y*56+out*163,Y*179+out*204,Y*643+out*84,27,46},13,7);
        }
        // The shoots have sub-texel sections at street atlas resolution.
        // Retain the ray occluders and use two-sided sky on these blades.
        bool charts=g.charted;g.charted=false;
        int count=far?7:10;
        size_t start=g.v.size();
        for(int i=0;i<count;i++)crown(trunk,.33f+.67f*i/(count-1),i);
        g.charted=charts;
        for(size_t i=start;i<g.v.size();i++){
            // Wires and balconies leave a high, open side to the crown.
            auto& v=g.v[i];
            V delta=v.p.xyz-foot;
            float scale=far?1972.f:1850.f;
            if(delta.z>scale*.48f){
                float u=(delta.z-.48f*scale)/(.52f*scale);
                float t=tanhf(u);
                v.p.z=foot.z+scale*(.48f+.52f*t);
                v.n.xyz=unit(v.n.xyz*V{1,1,1/std::max(.148f,1-t*t)});
            }
        }
        skylight(foot,first,index);
    }
    void row(){
        build({-5260,flagstone,-5688},12214,1680,.01f,.51f,10236);
        build({4030,flagstone,-5643},11274,1591,-.015f,.333f,67281);
        build({-7143,flagstone,-14589},7974,1330,.02f,.58f,9921,true);
        build({3723,flagstone,-14612},8209,1520,-.02f,.264f,8715,true);
    }
};
} // namespace jf::curtain
