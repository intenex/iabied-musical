#pragma once
#include "waterfront.hpp"

namespace jf::curtain {
// A ferry building at the end of a covered jetty. Its quay paving is
// level with the waterfront, one short ramp above the boarding floats.
struct Exchange : Waterfront {
    using Waterfront::Waterfront;
    static constexpr V origin{-65.8f,quay,-370.5f};
    static constexpr float pivot=31.85f,face=4.285f;
    static constexpr int hands=8;
    static constexpr float start=7*3600+2*60;
    Paint brick{0x984c39,BLOCK},buff{0xdaa66a,WALL},cream{0xe4d3af,WALL},
        frame{0x315a60,STEEL},slate{0x384858,TILE},trim{0x21394c,MATTE},
        timber{0x75412e,WOOD},pane{0x4c7787,GLASS},warm{0xe4a562,GLASS},
        dial{0x9d875f,LAMP},gilding{0xdba952,BRASS},inkBlue{0x101125,MATTE};
    static Frame axle(int i,float t){
        // Both pointers run continuously, at 12:1. Looking at any
        // of the four faces from outside, +X is three o'clock.
        bool minute=i%2;
        float period=minute?3600.f:43200.f;
        float angle=-(tau/period)*(start+t);
        return Frame{1000*origin}.turn(Y,(i/2)*.5f*pi)
            .offset({0,pivot*1000,(face+(minute?.237f:.126f))*1000}).turn(Z,angle);
    }
    void hand(bool longOne){
        float reach=longOne?2.242f:1.548f;
        float w=longOne?.222f:.285f;
        box({0,.5f*reach-.223f,0},{w,reach+.459f,.051f},.013f,inkBlue);
        box({0,-.401f,0},{w*1.75f,.238f,.082f},.029f,inkBlue);
        {
            Scope diamond(g,Frame{{0,.746f*reach,.036f}}.turn(Z,.25f*pi));
            box({},vec(w*1.53f)*V{1,1,.174f},.017f,inkBlue);
        }
        if(longOne){
            stud({0,0,.011f},.222f,.073f,trim,12);
            stud({0,0,.08f},.109f,.065f,bronze,12);
        }
    }
    void clock(){
        Scope centre(g,Frame{{0,pivot,face}});
        stud({0,0,-.41f},3.438f,.35f,slate,56);
        stud({0,0,-.21f},2.973f,.211f,dial,56);
        {
            Scope edge(g,Frame{}.turn(X,pi*.5f));
            band({},3.387f,.153f,cream,60,8);
            band({},3.101f,.148f,frame,60,7);
            band({},2.925f,.06f,gilding,60,5);
            band({},2.512f,.036f,trim,60,4);
        }
        // Etched rings over the opaline dial. Keep the centre bright
        // enough to read both dark pointers through the river mist.
        {
            Scope inset(g,Frame{{0,0,.022f}}.turn(X,.5f*pi));
            band({},1.977f,.024f,bronze,60,4);
            band({},1.897f,.017f,gilding,60,4);
            band({},.672f,.018f,gilding,36,4);
            band({},.588f,.021f,bronze,36,4);
        }
        for(int k=0;k<12;++k){
            Scope lobes(g,Frame{}.turn(Z,tau*k/12));
            for(float side:{-1.f,1.f}){
                V a={.304f*side,1.541f,.017f};
                g.rod({0,1.887f,.017f},a,.012f,buff,4);
                g.rod(a,{0,.694f,.017f},.011f,buff,4);
            }
            g.oval({0,2.122f,.023f},{.058f,.058f,.043f},trim,8,4);
        }
        for(int j=0;j<60;++j){
            bool hour=j%5==0;
            Scope mark(g,Frame{}.turn(Z,j*tau/60));
            float w=hour?.186f:.058f,h=hour?.567f:.181f;
            box({0,2.86f-h*.5f,.033f},{w,h,.052f},0,inkBlue);
            if(hour&&j%15==0)box({0,2.29f,.026f},{.39f,.112f,.075f},0,trim);
        }
    }
    // A recessed, round-headed transom with a projecting stone key.
    void arch(V center,float radius,float drop,Paint glass,int n=10){
        Scope at(g,Frame{center});
        for(float s:{-1.f,1.f}){
            box({s*(radius+.114f),-.5f*drop,.119f},{.337f,drop+.031f,.33f},0,cream);
            box({s*(radius+.132f),-.026f,.146f},{.538f,.146f,.437f},0,buff);
        }
        g.patch(n,1,[&](float u,float v){
            float a=u*pi;
            return Vertex(V{cosf(a)*radius,sinf(a)*radius*v-drop*(1-v),.041f},glass,{},Z);
        });
        g.patch(n,1,[&](float u,float v){
            float a=u*pi;
            return Vertex(V{cosf(a),sinf(a),0}*(radius-.02f+.315f*v)+.246f*Z,cream,{},Z);
        });
        for(int j=-2;j<=2;j++){
            float x=radius*j/2.906f;
            g.rod({x,-drop,.117f},{x,root(sq(radius)-x*x),.117f},.062f,trim,5);
        }
        for(float y:{.31f,.669f}){
            box({0,-drop*y,.109f},{2*radius,.075f,.061f},0,trim);
        }
        for(float side:{-1.f,1.f}){
            V a={0,0,.061f},b={side*radius*.742f,.671f*radius,.061f};
            g.rod(a,b,.041f,frame,5);
        }
        box({0,0,.118f},{2*radius,.134f,.147f},0,frame);
        box({0,-drop,.116f},{2*radius+.52f,.147f,.267f},0,cream);
        box({0,radius+.108f,.228f},{.373f,.493f,.352f},0,buff);
    }
    void tower(){
        // Square piers rise past the ticket hall to the dial cornice.
        box({0,17.81f,0},{7.96f,35.64f,7.96f},0,brick);
        for(float s:{-1.f,1.f})for(float t:{-1.f,1.f}){
            box({s*3.781f,17.74f,t*3.781f},{.816f,35.46f,.816f},0,cream);
            box({s*3.816f,35.428f,t*3.816f},{1.419f,1.277f,1.419f},0,buff);
            spin({s*4.03f,36.34f,t*4.03f},{{.39f,0},{.43f,.42f},{.133f,1.83f},{0,2.712f}},patina,8);
        }
        for(auto [y,w,d]:{V{11.61f,9.33f,.686f},V{17.132f,8.467f,.389f},
                              V{26.835f,8.77f,.437f},V{27.467f,9.411f,.656f},
                              V{35.971f,9.74f,.711f}})
            box({0,y,0},{w,d,w},0,cream);
        for(int i=0;i<4;++i){
            Scope side(g,Frame{}.turn(Y,i*.5f*pi));
            clock();
            for(int j=-1;j<=1;j++){
                arch({2.142f*j,24.638f,3.99f},.821f,5.734f,j?pane:warm);
                box({2.143f*j,15.3f,4.041f},{1.23f,1.962f,.13f},0,frame);
                for(int k=-1;k<=1;k++)
                    box({2.143f*j+.321f*k,15.3f,4.122f},{.24f,1.74f,.085f},0,lamp.tint(.343f));
            }
        }
        // Verdigris lantern above a copper skirt with eight raised ribs.
        box({0,36.429f,0},{10.136f,.357f,10.136f},0,slate);
        spin({0,36.561f,0},{{5.127f,0},{3.72f,.961f},{2.88f,2.447f},
             {2.34f,3.41f},{2.55f,3.67f},{0,3.67f}},patina,16);
        spin({0,40.22f,0},{{1.833f,0},{1.833f,3.349f}},dial.tint(.692f),16);
        for(int j=0;j<8;++j){
            Scope rib(g,Frame{}.turn(Y,tau*j/8));
            g.rod({0,36.64f,5.16f},{0,37.69f,3.654f},.126f,jade,5);
            g.rod({0,37.69f,3.654f},{0,39.971f,2.391f},.119f,jade,5);
            box({0,41.91f,1.863f},{.339f,3.79f,.408f},0,frame);
        }
        spin({0,43.39f,0},{{2.44f,0},{2.47f,.396f},{1.92f,.517f},{1.791f,1.181f},
             {1.42f,1.69f},{.94f,1.998f},{.57f,2.647f},{0,3.117f}},jade,24);
        g.rod({0,45.76f,0},{0,50.678f,0},.119f,bronze,6);
        g.oval({0,46.432f,0},vec(.422f),gilding,10,7);
        g.oval({0,50.65f,0},vec(.211f),lamp,8,5);
    }
    void platform(float x,float z,float w,float l,float level=0){
        box({x,level-.483f,z},{w,.908f,l},0,flint);
        box({x,level-.098f,z},{w+.27f,.187f,l+.27f},0,ivory);
        int nx=std::max(1,int(ceilf((w-1)/4.82f))),nz=std::max(1,int(ceilf((l-1)/4.82f)));
        for(int i=0;i<=nx;++i)for(int j=0;j<=nz;++j){
            if(i&&i<nx&&j&&j<nz)continue;
            V p={x+(w-1.13f)*(float(i)/nx-.5f),level,z+(l-1.13f)*(float(j)/nz-.5f)};
            box(p-Y*2.414f,{.726f,3.571f,.726f},0,concrete);
            box(p-Y*.988f,{1.33f,.516f,1.33f},0,basalt);
            if(i>0&&i<nx&&j==nz){
                g.rod(p+V{.3f,-.91f,.427f},p+V{1.663f,-2.49f,.427f},.147f,wire,5);
            }
        }
    }
    void hall(){
        platform(0,-6.78f,71.23f,34.965f);
        for(float s:{-1.f,1.f}){
            Scope at(g,Frame{}.turn(Y,s<0?pi:0));
            Scope wing(g,Frame{{0,0,-s*.64f}});
            box({17.646f,5.253f,0},{27.167f,10.589f,11.073f},0,brick);
            for(float r:{-1.f,1.f}){
                Scope face(g,Frame{{17.646f,0,0}}.turn(Y,r<0?pi:0));
                for(int i=-2;i<=2;++i){
                    arch({5.327f*i,7.311f,5.56f},1.883f,4.97f,i?pane:warm);
                    box({5.327f*i,3.21f,5.683f},{4.3f,.213f,.374f},0,cream);
                    box({5.327f*i,1.21f,5.61f},{3.691f,2.131f,.244f},0,frame);
                    for(int j:{-1,1}){
                        float x=5.327f*i+j*.812f;
                        box({x,1.384f,5.754f},{1.446f,1.384f,.122f},0,warm);
                        box({x,1.556f,5.812f},{1.488f,.084f,.14f},0,frame);
                        for(int k:{-1,1})
                            box({x+k*.246f,1.41f,5.813f},{.047f,1.406f,.131f},0,frame);
                        box({x,.628f,5.83f},{1.584f,.113f,.335f},0,timber);
                    }
                }
                for(int i=-3;i<3;++i){
                    V p={(i+.5f)*5.327f,5.276f,5.68f};
                    box(p,{.669f,10.416f,.642f},0,cream);
                    stud(p+V{0,.17f,.216f},.429f,.166f,trim,14);
                    stud(p+V{0,.17f,.362f},.303f,.156f,lamp.tint(.83f),12);
                    stud(p+V{0,.17f,.514f},.057f,.01f,bronze,9);
                }
                box({0,10.24f,5.72f},{27.45f,.62f,.761f},0,buff);
                box({0,10.59f,5.767f},{27.483f,.152f,1.02f},0,cream);
                // Barrel vault in bays, with a raised centre strip.
                auto arc=[](float t){
                    return V{0,10.67f+3.522f*sinf(pi*t),6.098f*cosf(pi*t)};
                };
                if(r>0){
                    for(int i=0;i<10;++i){
                        float x=-13.62f+2.724f*i;
                        for(float inset:{0.f,.375f,.625f}){
                            int n=inset==.375f?4:6;
                            g.patch(1,n,[&](float u,float v){
                                float t=inset+v*n/16;
                                return Vertex((x+u*2.724f)*X+arc(t),n==4?pane:patina);
                            });
                        }
                        for(int j=0;j<12;++j)
                            g.rod(x*X+arc(j/12.f),x*X+arc((j+1)/12.f),.089f,jade,5);
                    }
                    for(float x:{-13.572f,13.572f}){
                        g.patch(12,1,[&](float u,float v){
                            V p=arc(u);
                            p.x=x;p.y=mix(10.51f,p.y,v);
                            return Vertex(p,warm,{},X);
                        });
                        for(int j=0;j<=12;++j){
                            V p=x*X+arc(j/12.f);
                            g.rod({x,10.336f,p.z},p,.081f,trim,5);
                        }
                    }
                    box({0,14.273f,0},{27.588f,.261f,.754f},0,jade);
                }
            }
        }
        for(float s:{-1.f,1.f}){
            Scope end(g,Frame{}.turn(Y,s<0?pi:0));
            arch({0,7.773f,4.012f},2.658f,7.55f,warm,16);
            box({0,4.25f,4.273f},{7.632f,.393f,1.368f},0,frame);
            for(float q:{-1.f,1.f}){
                g.rod({q*2.36f,6.977f,4.11f},{q*2.36f,4.355f,4.877f},.071f,trim,6);
                g.rod({q*.67f,.02f,4.172f},{q*.67f,3.947f,4.172f},.103f,trim,6);
            }
        }
        tower();
    }
    // Brackets cast shadows across the glazed ticket windows. Give
    // the landing a guardrail with gaps at the two boarding ramps.
    void terrace(){
        for(float side:{-1.f,1.f}){
            for(float x:{6.074f,16.699f,30.361f}){
                float width=x<10?12.126f:8.465f;
                float a=side*x;
                for(float y:{.53f,1.036f})
                    g.rod({a-width/2,y,10.356f},{a+width/2,y,10.356f},.053f,trim,6);
                for(int k=0;k<=7;++k){
                    V p={a+width*(k/7.f-.5f),-.051f,10.356f};
                    g.rod(p,p+Y*1.138f,.061f,frame,6);
                    if(!k||k==7)g.oval(p+Y*1.167f,vec(.073f),bronze,6,4);
                }
            }
            for(float x:{6.533f,14.36f,27.2f,34.486f}){
                V post={side*x,0,9.343f};
                g.rod(post,post+Y*3.06f,.086f,frame,7);
                spin(post,{{.292f,0},{.217f,.43f},{.141f,.518f},{.09f,1.633f}},trim,9);
                for(float d:{-1.f,1.f}){
                    g.rod(post+Y*2.43f,post+V{d*.486f,3.19f,0},.043f,frame,6);
                    g.rod(post+Y*3.031f,post+V{d*.484f,3.031f,0},.043f,frame,6);
                    V globe=post+V{d*.492f,3.368f,0};
                    g.oval(globe,{.218f,.276f,.218f},lamp,9,6);
                    spin(globe,{{.227f,.113f},{.237f,.192f},{.071f,.309f},{0,.54f}},trim,8);
                }
            }
            V p={side*15.767f,.04f,10.464f};
            Scope ring(g,Frame{p+Y*.737f}.turn(X,.5f*pi));
            band({},.38f,.079f,coral,24,6);
            for(int k=0;k<4;k++){
                float a=k*tau/4+.25f*pi;
                g.rod(.38f*V{cosf(a-.143f),0,sinf(a-.143f)},
                      .38f*V{cosf(a+.143f),0,sinf(a+.143f)},.083f,cream,8);
            }
        }
    }
    void boarding(){
        for(float s:{-1.f,1.f}){
            float x=s*23.47f;
            float y=landing-quay;
            platform(x,24.51f,8.382f,34.714f,y);
            for(float a:{-1.f,1.f}){
                float d=x+2.711f*a;
                for(int j=0;j<=6;++j){
                    float z=10.48f+4.89f*j;
                    g.rod({d,y,z},{d,3.46f,z},.153f,frame,6);
                    g.rod({d,1.75f,z},{x,3.495f,z},.115f,trim,5);
                    g.rod({x,3.38f,z},{x,4.473f,z},.118f,wire,5);
                    if(a>0)g.oval({x,3.18f,z},vec(.217f),lamp.tint(.876f),6,4);
                }
                Scope sheet(g,Frame{{x+1.627f*a,3.931f,25.128f}}.turn(Z,-a*.346f));
                box({},{3.501f,.182f,31.53f},0,patina);
                box({1.667f*a,0,0},{.137f,.324f,31.787f},0,frame);
            }
            box({x,4.54f,25.128f},{.299f,.241f,31.89f},0,jade);
            // A fender halfway below the painted foot of each pile.
            for(int i=0;i<5;++i)for(float a:{-1.f,1.f}){
                V p={x+4.421f*a,y,12.771f+7.143f*i};
                g.rod(p-Y*2.413f,p+Y*1.581f,.331f,timber,8);
                g.rod(p+Y*1.46f,p+Y*1.738f,.354f,ivory,8);
                g.rod(p-Y*.869f,p+Y*.279f,.461f,trim,8);
                if(i==4)g.oval(p+Y*1.842f,vec(.17f),lamp,7,4);
            }
            {
                Scope ramp(g,Frame{{x,y*.5f-.136f,14.98f}}.turn(X,atanf(-y/8.9f)));
                box({},{4.3f,.292f,9.083f},0,rail);
                for(float a:{-1.f,1.f}){
                    box({2.11f*a,.958f,0},{.119f,.107f,9.213f},0,zinc);
                    for(int i=-2;i<=2;++i)
                        box({2.11f*a,.508f,2.21f*i},{.098f,.939f,.102f},0,zinc);
                }
            }
        }
    }
    void build(){
        Scope terminal(g,Frame{origin});
        hall();boarding();terrace();
    }
};
} // namespace jf::curtain
