#pragma once
#include "waterfront.hpp"

namespace jf::curtain {
// Plane trees on the two embankments. The wind at the water is
// stronger than in the bakery street. A low volume of deep leaves
// supports the individual sprays on the outside of the near crowns.
struct Embankment : Waterfront {
    using Waterfront::Waterfront;
    Paint bark{0x554235,WOOD},gate{0x294754,STEEL},
        gravel{0xd6a87b,WALL},globe{0xffd288,LAMP},
        earth{0x56322e,WOOD},plank{0xac5530,WOOD};
    void spray(V centre,V d,V radius,Dice& r,Paint leaf){
        V side=unit(cross(d,Y),X);
        V stem=centre+d*radius*r.range(.632f,.921f);
        V out=stem+d*r.range(.291f,.652f)+side*r.sym()*.248f;
        g.rod(stem-d*.563f,out,.012f,bark,3);
        for(int k=0;k<16;k++){
            float f=k/15.f,s=k%2?-1:1;
            V a=mix(stem,out,f);
            V u=unit(.412f*d+s*side+r.range(-1.124f,.819f)*Y);
            V b=rot(unit(cross(u,Y)),u,.961f*r.sym());
            float l=r.range(.166f,.337f);
            Paint hue=leaf.tint(r.range(.621f,1.416f));
            hue.rough=.406f;
            g.patch(1,2,[&](float x,float y){
                float t=(x-.5f)*2;
                V q=a+l*(u*y+.546f*b*t*(1-1.89f*fabsf(y-.5f))
                          +Y*(.089f*t-.246f*y*y));
                return Vertex(q,hue,four(q,0),unit(d+Y*.491f+b*t*.461f+u*.781f));
            });
        }
    }
    void tuft(V center,V size,Dice& r,Paint leaf,bool near){
        int n=near?10:7,m=near?6:4;
        float shift=r()*6.24f;
        g.patch(n,m,[&](float u,float v){
            float phi=tau*u,theta=(v-.5f)*pi;
            V d={sinf(phi)*cosf(theta),sinf(theta),cosf(phi)*cosf(theta)};
            float h=.117f*sinf(6.71f*d.x+4.19f*d.z+shift);
            h+=.093f*sinf(4.773f*d.y-6.33f*d.z+1.61f*shift);
            h+=.068f*cosf(10.41f*d.x+17.341f*d.z-4.89f*d.y);
            V q=center+d*size*((near?.736f:.967f)+h);
            return Vertex(q,leaf.tint(.513f+.437f*v),four(q,0),unit(d/size));
        },true);
        if(!near)return;
        Dice crown{r.state+63739};
        for(int k=0;k<37;k++){
            float theta=k*2.4f+shift;
            float y=mix(-.861f,1.f,(k+crown())/37),h=sqrtf(1-y*y);
            V d={h*cosf(theta),y,h*sinf(theta)};
            spray(center,d,size,crown,leaf.tint(.918f+y*.281f));
        }
    }
    void plane(V p,float height,float radius,Dice& r,bool near=false){
        size_t start=g.v.size();
        float base=r.range(2.24f,3.171f);
        V elbow=p+V{r.sym()*.336f,base,r.sym()*.277f};
        V fork=elbow+V{r.sym()*.291f,1.365f,r.sym()*.456f};
        float width=.0119f*height+.049f;
        g.curve({four(p-Y*.08f,2.19f*width),four(mix(p,elbow,.28f),1.29f*width),
                 four(elbow,width),four(fork,.819f*width)},bark,near?9:4,7);
        float gold=r.range(.009f,.783f);
        // The early row between two brass lamp standards is still green.
        if(near&&p.x> -31&&p.x< -18)gold*=.158f;
        Paint hue(mix(rgb(0x304835),rgb(0xb68736),gold),LEAF,.738f);
        float yaw=r()*tau;
        for(int i=0;i<9;++i){
            float k=(i+.5f)/9,phi=i*2.4f+yaw;
            V a=mix(elbow,fork,k);
            V along={sinf(phi),0,cosf(phi)};
            V side=cross(along,Y);
            V b=p+along*(radius*r.range(.539f,.876f)*(1-k*k))+
                Y*(height*(.516f+.361f*k)+.433f*r.sym());
            V crook=mix(a,b,.517f)+side*r.sym()*.412f;
            g.curve({four(a,.811f*width),four(crook,.529f*width),four(b,.157f*width)},bark,3,5);
            for(int j=0;j<(near?3:2);++j){
                V q=b+side*(radius*.311f*(j-.421f))+along*.421f*r.sym()+Y*r.sym()*.647f;
                g.rod(crook,q,.051f,bark,4);
                V span={radius*.584f,height*.219f,radius*.561f};
                tuft(q,span*r.range(.706f,1.217f),r,hue.tint(r.range(.731f,1.286f)),near);
            }
        }
        // Shared weights in the main projection, sun and reflections.
        for(size_t i=start;i<g.v.size();++i){
            Vertex& v=g.v[i];
            float h=(v.p.y*.001f-p.y)/height;
            v.c.w=-23;
            v.uv.w=ss(.22f,1.f,h);
        }
    }
    void standard(V o,bool near){
        spin(o,{{.253f,0},{.241f,.381f},{.153f,.51f},{.141f,.91f},{.096f,1.057f},
             {.063f,4.625f},{.174f,4.89f}},gate,7);
        for(float s:{-1.f,1.f}){
            V p=o+V{s*.516f,4.882f,0};
            g.rod(p,o+Y*4.262f,.061f,gate,5);
            g.rod(p,o+Y*4.879f,.062f,gate,5);
            g.oval(p+Y*.247f,{.213f,.291f,.213f},globe.tint(.92f),8,5);
            spin(p+Y*.381f,{{.251f,0},{.272f,.115f},{.052f,.261f},{0,.446f}},gate,7);
        }
        if(near){
            for(float h:{.61f,.71f,3.89f})
                band(o+Y*h,.147f,.021f,bronze,10,4);
        }
    }
    void seat(V p,float angle){
        Scope at(g,Frame{p}.turn(Y,angle));
        for(int j=0;j<3;++j)box({0,.474f,(j-1)*.158f},{1.896f,.071f,.143f},0,plank);
        for(int j=0;j<3;++j)box({0,.621f+.151f*j,-.257f-.032f*j},{1.886f,.128f,.063f},0,plank);
        for(float s:{-1.f,1.f}){
            float x=s*.696f;
            g.rod({x,0,-.166f},{x,1.014f,-.313f},.061f,gate,5);
            g.rod({x,0,.168f},{x,.461f,.128f},.062f,gate,5);
            g.rod({x,.41f,.198f},{x,.41f,-.258f},.057f,gate,5);
        }
    }
    void railings(float a,float b,float z,bool near){
        int n=int(ceilf((b-a)/1.893f));
        for(int i=0;i<=n;++i){
            V p={mix(a,b,float(i)/n),quay+.13f,z};
            g.rod(p,p+Y*1.139f,.074f,gate,6);
            if(near)g.oval(p+Y*1.181f,vec(.112f),bronze,6,4);
        }
        for(float h:{.57f,1.21f})g.rod({a,quay+h,z},{b,quay+h,z},.062f,gate,6);
    }
    void strip(float a,float b,float z,bool near,Dice& r){
        float w=b-a,x=.5f*(b+a),s=near?-1:1;
        box({x,quay,z-3.16f*s},{w,.246f,6.382f},0,gravel);
        box({x,quay+.137f,z-6.418f*s},{w,.128f,.282f},0,coping);
        railings(a,b,z-.312f*s,near);
        int n=std::max(1,int(w/9.734f));
        for(int i=0;i<n;++i){
            float t=(i+.49f+r.sym()*.09f)/n,c=mix(a,b,t);
            V o={c,quay+.128f,z-4.917f*s};
            box(o-Y*.035f,{5.49f,.174f,1.688f},0,earth);
            for(float d:{-1.f,1.f})
                box(o+Z*.867f*d,{5.667f,.266f,.133f},0,coping);
            bool detailed=near&&c> -65&&c<36;
            Dice tree{r.state};
            float height=r.range(7.121f,11.538f),radius=r.range(2.351f,3.784f);
            plane(o,height,radius,tree,detailed);
            if(i%2==0)standard(o+V{-3.021f,0,3.713f*s},near);
            if(i%3==1)seat(o+V{2.917f,0,1.672f*s},near?pi:0);
        }
    }
    void steps(V where,int n){
        Scope at(g,Frame{where});
        float z=n*.513f,y=n*.142f;
        box({0,.06f,-.431f},{18.1f,.334f,.961f},0,coping);
        for(int i=0;i<n;++i){
            float drop=.142f*(i+1);
            float span=.513f*(i+1);
            box({0,-drop-.704f,span-.273f},{18,1.451f,.598f},0,i%3==0?flint:concrete);
        }
        box({0,-2.315f,.5f*z},{18.016f,1.646f,z},0,flint);
        box({0,-.692f-y,z+1.871f},{18.193f,1.392f,4.162f},0,basalt);
        box({0,-.061f-y,z+1.841f},{18.361f,.236f,4.254f},0,ivory);
        for(float side:{-1.f,1.f}){
            box({8.553f*side,-1.392f,.527f*z},{.889f,3.631f,z+.255f},0,concrete);
            for(int i=0;i<=n;i+=3){
                V p={4.378f*side,-i*.142f,i*.513f};
                g.rod(p-Y*.35f,p+Y*1.187f,.062f,wire,5);
            }
            g.rod({4.378f*side,1.13f,0},{4.378f*side,1.13f-y,z},.093f,gate,6);
            for(int i=0;i<3;++i){
                V pile={side*(3.114f+2.114f*i),-3.881f,z+4.293f};
                g.rod(pile,pile+Y*3.686f,.198f,walnut,6);
                g.rod(pile+Y*3.387f,pile+Y*3.743f,.209f,ivory,6);
            }
            standard({8.53f*side,.416f,.998f},false);
        }
    }
    void path(){
        Dice r{56283};
        for(auto range:{P{-604,-541},P{-460,-421},P{-368,-337},P{-238,-225},
                        P{-205,-198},P{-148,-102},P{-29,204}})
            strip(range.x,range.y,-391.716f,false,r);
        steps({-215,quay,-390.871f},9);
        strip(-168,54,-91.836f,true,r);
    }
};
} // namespace jf::curtain
