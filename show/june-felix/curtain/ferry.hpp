#pragma once
#include "waterfront.hpp"

namespace jf::curtain {
// A harbour packet, in metres. The keel points down the X axis, the
// origin is the flotation centre. The wall-sided middle narrows into
// a transom at the stern and a raked, flared bow above the waterline.
struct Ferry : Waterfront {
    using Waterfront::Waterfront;
    static constexpr float aft=-13.78f,bow=14.84f,beam=3.598f;
    static constexpr float lower=1.686f,promenade=4.276f;
    Paint sea{0x165562,GLAZE},cap{0x15334a,GLAZE},maroon{0xa94425,GLAZE},
        enamel{0xf1e4c7,GLAZE},tread{0x86624b,WOOD},flotation{0xff6122,GLAZE},
        hullRed{0x844035,MATTE},strip{0xe09844,GLAZE},ebony{0x221f29,MATTE},
        glass{0x284151,GLASS},lightGlass{0xb16e39,GLASS},fair{0xfece89,LAMP},
        starboard{0x41df92,LAMP},port{0xe3311a,LAMP};
    static constexpr float speed=6.132f,crossing=.546f,wander=2.11f,rate=.12f;
    static float drift(float t){return -crossing+wander*rate*cosf((t-72)*rate);}
    // The wake follows the earlier course even after the wheel turns.
    struct Track {Frame pose;Q curve;};
    static Track track(Frame pose,float t){
        return {pose,{wander,rate,(t-72)*rate,hypotf(speed,drift(t))}};
    }
    static Frame frame(float t){
        float s=t-72,theta=rate*s;
        V track={47.43f-speed*s,tide+.042f*sinf(1.93f*s)+.023f*sinf(2.65f*s+.75f),
                 -228-crossing*s+wander*sinf(theta)};
        V x=unit(V{-speed,0,drift(t)});
        float roll=.0117f*sinf(1.714f*s+.2f)+.0077f*sinf(2.28f*s+.81f);
        float pitch=.0032f*cosf(1.93f*s)+.0013f*cosf(2.65f*s+.75f);
        return Frame{1000*track,x,Y,cross(x,Y)}.turn(Z,pitch).turn(X,roll);
    }
    static float width(float h){
        float u=ramp(5.71f,bow,h),v=ramp(-8.2f,aft,h);
        return beam*(1-u*u*(.993f+.977f*(1-u))-.233f*v*v);
    }
    static float deck(float h){
        return lower+.586f*sq(ramp(6.87f,bow,h))+.138f*sq(ramp(-10.1f,aft,h));
    }
    static V mould(float x,float h,float side){
        float fore=ss(5.8f,bow,x),stern=ss(-8.7f,aft,x);
        float edge=deck(x);
        float flare=1-.057f*(edge-h)-.131f*sq(std::max(.0f,-h));
        float rake=(.447f*fore-.211f*stern)*(edge-h);
        return {x-rake,h,width(x)*flare*side};
    }
    static V toe(float x,float s){return {x,deck(x),width(x)*s};}
    void hull(){
        for(float s:{-1.f,1.f}){
            auto skin=[&](float a,float b,Paint paint){
                g.patch(56,3,[&](float u,float v){
                    float x=mix(aft,bow,u);
                    float h=mix(a,b>1.62f?deck(x):b,v);
                    return Vertex(mould(x,h,s),paint,Q{x,h,s,0});
                },false,s);
            };
            skin(-1.646f,.091f,hullRed);
            skin(.091f,.334f,maroon);
            skin(.334f,1.017f,cap);
            skin(1.017f,1.153f,strip);
            skin(1.153f,2.35f,sea);
            for(float x:{aft,bow}){
                g.patch(3,4,[&](float u,float v){
                    float h=mix(-1.646f,deck(x),v);
                    return Vertex(mould(x,h,s*u),sea);
                },false,(x==aft?1:-1)*s);
            }
            // Rubbing strakes with little gaps at rail supports.
            for(float h:{-.057f,-.449f}){
                g.tube(56,7,[&](float t){
                    float x=mix(aft,bow,t);
                    V p=mould(x,deck(x)+h,s);
                    return four(p,h>-.2f?.093f:.066f);
                },h>-.2f?enamel:ebony);
            }
            for(float h:{.371f,.734f,1.048f}){
                g.tube(48,6,[&](float t){
                    V p=toe(mix(aft,bow,t),s*.974f);
                    return four(p+Y*h,h>1?.058f:.026f);
                },h>1?tread:enamel);
            }
            for(int i=0;i<=22;++i){
                V p=toe(mix(aft,bow,i/22.f),s*.974f);
                g.rod(p,p+Y*1.041f,.041f,enamel,6);
            }
            for(int k=-4;k<=3;k++){
                float x=k*1.711f;
                V p=mould(x,.751f,s);
                Scope here(g,Frame{p}.turn(X,s*pi*.5f));
                cylinder({},.182f,.091f,alloy,10,.014f);
                cylinder(Y*.086f,.137f,.038f,night,10,.009f);
            }
            // Heavy rubber fenders below the two boarding gates.
            for(float x:{-8.397f,-7.131f,5.922f,7.379f}){
                V p=toe(x,s);
                V a=p+V{0,.384f,s*.024f};
                V b=p+V{0,-1.256f,s*.144f};
                g.rod(a,b,.047f,enamel,5);
                g.rod(mix(a,b,.387f),b,.172f,ebony,8);
                for(float u:{.438f,.861f})
                    g.rod(mix(a,b,u),mix(a,b,u+.047f),.181f,zinc,7);
            }
        }
        g.patch(56,1,[&](float u,float v){return Vertex(toe(mix(aft,bow,u),1-2*v),tread);});
        for(float h:{.393f,.736f,1.04f})
            g.rod(toe(aft,-.98f)+Y*h,toe(aft,.98f)+Y*h,.044f,enamel,7);
        for(float s:{-.6f,-.2f,.2f,.6f}){
            V p=toe(aft,s);
            g.rod(p,p+Y*1.04f,.041f,enamel,6);
        }
    }
    void lifeRing(V p,float s){
        Scope here(g,Frame{p}.turn(X,s*pi*.5f));
        band({},.351f,.102f,flotation,22,7);
        for(int j=0;j<4;j++){
            float a=(j+.5f)*pi*.5f;
            g.tube(3,7,[&](float u){
                float t=a+(u-.5f)*.511f;
                return four(.351f*V{sinf(t),0,cosf(t)},.109f);
            },white);
        }
    }
    void windows(V mid,float width,float height,int count,Paint trim){
        float pitch=width/count;
        box(mid,{width+.093f,height+.101f,.097f},.039f,trim);
        for(int i=0;i<count;++i){
            float x=pitch*(i+.5f-count*.5f);
            V p=mid+X*x;
            size_t start=g.v.size();
            Paint shade=i%8==2||i%6==4?lightGlass:glass;
            V size={pitch-.087f,height,.132f};
            box(p,size,0,shade);
            for(size_t j=start;j<g.v.size();++j){
                auto& v=g.v[j];
                V local=g.f.local(v.p.xyz)/1.e6f-p;
                v.uv={local.x/size.x,local.y/size.y,float(i),0};
            }
            box(p+Y*(.291f*height),{pitch,.047f,.151f},0,enamel);
        }
    }
    void transom(){
        // Painted gold name, stanchions and cleats on the after deck.
        // Work directly on the rake of the hull so the letters lie flat.
        auto surface=[&](float z,float y){
            V p=mould(aft,y,0);
            p.z=z;return p-X*.027f;
        };
        auto letter=[&](int col,std::initializer_list<Pair> points){
            V old{};bool first=true;
            for(Pair q:points){
                V p=surface((col-2)*.612f+.418f*(q.x-.5f),.766f+q.y*.519f);
                if(!first)g.rod(old,p,.042f,strip,6);
                old=p;first=false;
            }
        };
        letter(0,{{1,.957f},{.74f,1},{.21f,1},{0,.773f},{.191f,.567f},
                  {.801f,.433f},{1,.216f},{.761f,0},{.188f,0},{0,.11f}});
        letter(1,{{0,1},{.237f,0},{.51f,.577f},{.778f,0},{1,1}});
        letter(2,{{.5f,1},{.5f,0}});
        letter(3,{{0,0},{0,1},{1,1}});
        letter(3,{{0,.5f},{.792f,.5f}});
        letter(4,{{0,1},{1,1}});
        letter(4,{{.5f,1},{.5f,0}});
        for(float h:{deck(aft)-.069f,.472f,.251f}){
            float width=mould(aft,h,1).z;
            g.rod(surface(-width,h),surface(width,h),h>1?.106f:.067f,
                  h>1?enamel:h>.4f?ebony:maroon,8);
        }
        for(float s:{-1.f,1.f}){
            V p=surface(s*1.989f,1.066f);
            box(p,{.126f,.178f,.594f},.036f,cap);
            box(p-X*.067f,{.106f,.082f,.37f},0,ebony);
            V off=toe(-13.41f,.665f*s);
            cylinder(off-Y*.017f,.114f,.383f,zinc,9,.021f);
            cylinder(off+Y*.357f,.163f,.083f,ebony,9,.019f);
        }
    }
    // A strip of lifting water runs up each side of the flared bow.
    // Each spray seed carries a ballistic lifetime and outward speed.
    void surge(){
        Paint foam{0xb9dddc,GLAZE};
        Dice random{7488};
        for(float s:{-1.f,1.f}){
            g.patch(72,8,[&](float u,float v){
                float x=mix(bow,2.141f,u);
                V p=mould(x,0,s);
                p.z+=s*(-.211f+v*(.719f+1.971f*u));
                float slope=bell((v-.337f)/.292f);
                float life=ss(0,.143f,u)*ss(1,.16f,u);
                p.y=-.058f+.342f*slope*life;
                Vertex q(p,foam,Q{u,v,life,s});
                q.c.w=-36;
                return q;
            },false,s);
            for(int i=0;i<236;i++){
                float u=random.range(.093f,.719f);
                V p=mould(mix(bow,2.141f,u),.071f,s);
                float r=random.range(.012f,.054f);
                size_t start=g.v.size();
                g.oval(p,{r*1.26f,r,.831f*r},foam,5,3);
                Q dynamics={random(),random.range(.333f,.741f),s*random.range(2.07f,4.09f),
                            random.range(3.671f,5.938f)};
                for(size_t j=start;j<g.v.size();++j){
                    g.v[j].c.w=-37;
                    g.v[j].uv=dynamics;
                }
            }
        }
    }
    void foredeck(){
        for(float s:{-1.f,1.f}){
            V p=toe(11.493f,s*.561f);
            cylinder(p-Y*.051f,.172f,.409f,zinc,10,.026f);
            cylinder(p+Y*.362f,.224f,.097f,ebony,10,.026f);
            V stanchion=toe(13.828f,s*.711f);
            g.rod(stanchion,stanchion+Y*.573f,.084f,wire,7);
            g.rod(stanchion+Y*.536f,V{13.661f,2.67f,0},.058f,cap,6);
        }
        V capstan=toe(12.013f,0);
        spin(capstan,{{.421f,0},{.353f,.323f},{.311f,.529f},{.429f,.631f},{0,.648f}},wire,16);
        for(int i=0;i<4;i++)band(capstan+Y*(.191f+.081f*i),.331f,.046f,tread,16,6);
        g.rod(capstan+Y*.289f+Z*.318f,capstan+V{1.741f,.511f,.021f},.041f,tread,6);
    }
    void saloon(){
        box({-.367f,2.929f,0},{20.18f,2.493f,5.663f},.214f,enamel,2);
        box({-.367f,2.059f,0},{20.217f,.354f,5.719f},.093f,sea);
        box({-.419f,4.133f,0},{22.969f,.266f,6.68f},.113f,cap);
        box({-.419f,4.244f,0},{22.868f,.066f,6.637f},.03f,tread);
        for(float s:{-1.f,1.f}){
            Scope side(g,Frame{{0,0,2.846f*s}});
            windows({.17f,3.214f,0},11.466f,1.242f,10,cap);
            windows({-9.124f,3.214f,0},2.28f,1.242f,2,cap);
            windows({8.427f,3.214f,0},2.19f,1.242f,2,cap);
            for(float x:{-6.78f,6.619f}){
                box({x,2.847f,0},{1.201f,2.287f,.103f},.037f,teal);
                for(float edge:{-.273f,.273f}){
                    box({x+edge,3.192f,s*.047f},{.414f,1.143f,.067f},0,glass);
                    box({x+edge*.361f,2.439f,s*.061f},{.053f,.371f,.079f},0,brass);
                }
                box({x,3.831f,.089f*s},{.504f,.074f,.073f},0,fair);
            }
            for(float x:{-11.561f,-7.977f,-5.831f,-3.211f,-1.071f,1.069f,3.293f,5.827f,7.533f,10.011f}){
                g.rod({x,lower,s*.319f},{x,4.033f,.319f*s},.052f,enamel,6);
            }
            for(float x:{-10.327f,-3.293f,3.717f})lifeRing({x,2.379f,.771f*s},s);
        }
        for(float s:{-1.f,1.f}){
            Scope end(g,Frame{{s>0?9.743f:-10.477f,0,0}}.turn(Y,s*pi*.5f));
            windows({0,3.214f,0},5.174f,1.242f,5,cap);
        }
        // A covered stairway from the afterdeck, then the railings
        // and timber benches around the open upper deck.
        for(int i=0;i<=10;++i){
            V p={-13.041f+i*.199f,lower+(promenade-lower)*i*.101f,0};
            box(p,{.277f,.104f,1.038f},0,enamel);
            for(float s:{-1.f,1.f})if(i%2==0)
                g.rod(p+s*.534f*Z,p+s*.534f*Z+Y*.946f,.035f,zinc,6);
        }
        for(float s:{-1.f,1.f}){
            for(float y:{.348f,.711f,1.065f}){
                g.rod({-11.75f,promenade+y,s*3.127f},{10.867f,promenade+y,s*3.127f},y>1?.054f:.027f,enamel,6);
                for(float x:{-11.75f,10.867f})
                    g.rod({x,promenade+y,s*3.127f},{x,promenade+y,x<0?s*.591f:0},.037f,enamel,6);
            }
            for(int j=0;j<=18;j++){
                float x=mix(-11.75f,10.867f,j/18.f);
                g.rod({x,promenade,s*3.127f},{x,promenade+1.065f,s*3.127f},.037f,enamel,6);
            }
            for(float x:{-11.75f,10.867f})for(float z:{.586f,1.641f,2.53f})
                g.rod({x,promenade,s*z},{x,promenade+1.065f,s*z},.037f,enamel,6);
            g.rod({-13.041f,lower+.936f,s*.534f},{-10.971f,promenade+1.013f,s*.534f},.037f,zinc,6);
            for(int j=0;j<5;j++){
                float x=-10.38f+j*1.406f,z=1.627f*s;
                box({x,4.717f,z},{.537f,.131f,1.688f},.041f,tread);
                box({x-.243f,4.991f,z},{.093f,.501f,1.688f},.028f,tread);
                for(float sign:{-1.f,1.f})box({x,4.493f,z+.604f*sign},{.347f,.441f,.084f},0,zinc);
            }
            for(float x:{-8.241f,-1.74f,6.27f})lifeRing({x,4.925f,s*3.191f},s);
        }
    }
    void wheelhouse(){
        box({3.772f,5.42f,0},{9.931f,2.288f,4.618f},.273f,enamel,2);
        box({3.772f,4.713f,0},{9.98f,.756f,4.668f},.114f,sea);
        box({3.871f,6.581f,0},{10.928f,.217f,5.294f},.106f,maroon);
        box({3.871f,6.697f,0},{10.696f,.102f,5.191f},.046f,enamel);
        for(float s:{-1.f,1.f}){
            windows({3.671f,5.942f,s*2.324f},9.229f,.941f,8,cap);
            Scope end(g,Frame{{s>0?8.762f:-1.221f,0,0}}.turn(Y,pi*.5f*s));
            windows({0,5.942f,0},4.322f,.941f,4,cap);
            if(s>0)g.rod({-2.153f,5.546f,.087f},{2.153f,5.546f,.087f},.044f,zinc,6);
        }
        for(float s:{-1.f,1.f}){
            auto lantern=V{7.94f,6.743f,s*2.16f};
            cylinder(lantern,.164f,.101f,cap,9,.017f);
            cylinder(lantern+Y*.101f,.124f,.153f,s>0?starboard:port,9,.022f);
            box({.721f,6.971f,s*1.158f},{2.347f,.442f,1.406f},.137f,alloy);
            for(int i=0;i<6;i++)box({.22f+i*.246f,7.196f,s*1.158f},{.146f,.01f,1.097f},0,wire);
            // Paired rescue pods in chocks, lashed on both sides.
            V from={-2.719f,4.997f,s*1.783f};
            Scope raft(g,Frame{from}.turn(Z,-.5f*pi));
            spin({},{{0,-1.103f},{.321f,-1.064f},{.412f,-.916f},{.412f,.916f},
                     {.321f,1.064f},{0,1.103f}},white,12);
            for(float x:{-.641f,.641f}){
                band(Y*x,.412f,.049f,flotation,12,5);
                box({-.476f,x,0},{.468f,.167f,.734f},0,wire);
            }
        }
        // Raked funnel with the same sun and brass colours as the bridge.
        {
            Scope funnel(g,Frame{{-2.756f,4.247f,0}}.turn(Z,.147f));
            spin({},{{.891f,0},{.891f,.16f},{.829f,.18f},{.737f,2.673f}},maroon,18);
            cylinder({0,1.617f,0},.79f,.383f,enamel,18,.019f);
            cylinder({0,2.261f,0},.764f,.127f,strip,18,.019f);
            cylinder({0,2.593f,0},.782f,.693f,cap,18,.044f);
            cylinder({0,3.23f,0},.816f,.119f,ebony,18,.034f);
        }
        V mast={5.382f,6.747f,0};
        cylinder(mast,.096f,2.639f,zinc,8,.016f);
        g.rod(mast+V{0,1.751f,1.16f},mast+V{0,1.751f,-1.16f},.061f,enamel,6);
        for(float s:{-1.f,1.f}){
            g.rod(mast+Y*2.354f,mast+V{-2.19f,0,1.632f*s},.022f,alloy,5);
            g.rod(mast+Y*.713f,mast+V{0,1.751f,1.146f*s},.042f,alloy,6);
            cylinder(mast+V{0,1.739f,s*1.11f},.076f,.391f,cap,8,.016f);
        }
        cylinder(mast+Y*2.597f,.159f,.201f,fair,9,.033f);
        cylinder(mast+X*2.497f,.418f,.278f,alloy,16,.038f);
        g.oval(mast+V{2.497f,.271f,0},{.404f,.446f,.404f},white,12,7);
        V jack={aft+.292f,deck(aft),-.179f};
        g.rod(jack,jack+V{-.537f,3.543f,0},.054f,tread,7);
        g.oval(jack+V{-.537f,3.543f,0},vec(.081f),brassLeaf,9,5);
        g.patch(12,5,[&](float u,float v){
            V p=jack+V{-.525f+.134f*v-1.526f*u,3.469f-.883f*v-.136f*u,.229f*u};
            Vertex q(p,maroon,Q{u,v,0,0},Z);
            q.c.w=-31;
            return q;
        });
    }
    // Deck passengers for the crane shot. Feet and seat heights
    // come directly from the promenade and bench dimensions. Each head
    // can turn about its own neck, including in the reflected camera.
    void passenger(V p,float yaw,bool sit,int id,unsigned coat,unsigned hat){
        Dice dice{87631u+129u*unsigned(id)};
        Paint fabric(coat,MATTE);
        Paint capColour(hat,MATTE);
        Paint skin=dice()<.4f?Paint(0x9a5943):dice()<.4f?Paint(0xc6896c):Paint(0xf0b58b);
        Paint hair=id%3==1?Paint(0x594034):id%4==0?Paint(0xc19967):Paint(0x241c23);
        V offset=p+Y*promenade;
        Frame pose=Frame{offset}.turn(Y,yaw);
        Scope space(g,pose);
        float shoulder=sit?.212f:.229f;
        float stature=dice.range(.961f,1.087f);
        V seat={0,sit?.598f:.884f,0};
        V upper=seat+V{sit?.088f:.133f,.539f*stature,0};
        V neck=upper+V{.048f,.097f,0};
        Paint trousers=id%2?Paint(0x343344):Paint(0x424954);
        for(float s:{-1.f,1.f}){
            V hip=seat+s*.091f*Z;
            V foot={sit?.419f:s*.093f,.081f,s*.14f};
            V knee=V{sit?.433f:.037f,.481f,s*.137f};
            g.rod(hip,knee,.091f,trousers,7);
            g.rod(knee,foot,.073f,trousers,7);
            g.oval(knee,{.094f,.092f,.088f},trousers,7,4);
            g.oval(foot+X*.076f,{.164f,.079f,.066f},ebony,8,5);
            V a=upper+s*shoulder*Z;
            V elbow=a+V{sit?.109f:.226f,-.252f,s*.017f};
            V palm=elbow+(sit?V{.196f,-.232f,-s*.114f}:V{.261f,-.061f,-s*.093f});
            if(!sit&&s<0&&id%2)palm=elbow+V{.206f,.217f,.092f};
            g.rod(a,elbow,.086f,fabric,8);
            g.rod(elbow,palm,.074f,fabric,8);
            g.oval(elbow,vec(.084f),fabric,7,4);
            g.oval(palm,{.072f,.051f,.054f},skin,7,5);
            if(!sit&&s<0&&id%2)cylinder(palm+Z*.064f-Y*.055f,.054f,.157f,enamel,8,.019f);
        }
        g.oval(seat+Y*.021f,{.169f,.172f,.215f},sit?trousers:fabric,8,6);
        g.tube(5,10,[&](float u){
            return four(mix(seat,upper,u),.223f+.037f*u+.018f*cosf(u*tau));
        },fabric,Z,.684f);
        g.oval(upper,{.164f,.119f,.269f},fabric,9,6);
        g.rod(upper,neck+Y*.083f,.087f,skin,7);
        band(neck-Y*.04f,.117f,.058f,capColour,10,5);
        V head=neck+V{.039f,.161f,0};
        size_t first=g.v.size();
        g.oval(head,{.13f,.171f,.116f},skin,10,7);
        g.oval(head+V{.119f,.018f,0},V{.037f,.038f,.026f},skin,7,4);
        g.oval(head+V{-.037f,.079f,0},{.143f,.134f,.138f},hair,10,7);
        if(id%3==0){
            g.oval(head+V{-.121f,.017f,0},{.121f,.168f,.132f},hair,9,6);
            g.oval(head+V{-.212f,-.142f,0},{.102f,.213f,.089f},hair,8,5);
        }else if(id%3==1){
            g.oval(head+Y*.117f,{.162f,.124f,.146f},capColour,10,6);
            band(head+Y*.088f,.13f,.035f,capColour,12,5);
            if(id==1)g.oval(head+Y*.242f,vec(.056f),capColour,7,5);
        }
        for(size_t i=first;i<g.v.size();++i){
            auto& v=g.v[i];
            v.c.w=-33;
            v.uv=four(v.p.xyz-g.f.at(neck),float(id));
        }
    }
    void commute(){
        auto row=[&](int i,float z,float a,int id,unsigned dye,unsigned hat){
            passenger({-10.38f+i*1.406f,0,z},a,true,id,dye,hat);
        };
        row(0,1.658f,.126f,0,0x30495a,0xa64132);
        row(2,-1.272f,.42f,1,0xbe4635,0xf0b043);
        row(2,-1.967f,-.543f,2,0x364062,0x638e87);
        row(4,1.336f,-.118f,3,0xcc9038,0x267265);
        passenger({2.432f,0,-2.552f},1.567f,false,4,0xf1b33e,0xc34e47);
        passenger({1.719f,0,-2.547f},1.37f,false,5,0x385266,0x4c968c);
        passenger({9.874f,0,1.346f},-.137f,false,6,0x668575,0x92acba);
    }
    void build(){
        hull();transom();foredeck();surge();saloon();wheelhouse();commute();
    }
};
} // namespace jf::curtain
