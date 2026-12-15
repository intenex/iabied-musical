#pragma once
#include "waterfront.hpp"

namespace jf::curtain {
struct Suspension : Waterfront {
    using Waterfront::Waterfront;
    // Centreline of the two-lane suspension bridge. Stations increase
    // towards the far bank. Both approaches descend to street level.
    static Frame axis(){return Frame{{-40.5f,0,-245.5f}}.turn(Y,2.315f);}
    static constexpr float station=101,abutment=260,gauge=7.13f;
    static float road(float s){
        return mix(5.79f,quay,smooth(sat(fabsf(s)/abutment)));
    }
    static constexpr int spans=182;
    static float stationAt(float a){return (2*a-1)*abutment;}
    // Sample the actual chords of the deck mesh. Axles at the ends of
    // a long bus can rest on two different panels at once.
    static float runningSurface(float s){
        if(fabsf(s)>=abutment)return quay;
        int i=std::clamp(int((s/abutment+1)*(.5f*spans)),0,spans-1);
        float a=stationAt(float(i)/spans),b=stationAt(float(i+1)/spans);
        return mix(road(a),road(b),(s-a)/(b-a));
    }
    static float hanger(float s){
        if(fabsf(s)<=station)return 10.17f+sq(s/station)*36.33f;
        float t=(fabsf(s)-station)/(abutment-station);
        return mix(46.5f,quay+1.3f,t)-19.75f*t*(1-t);
    }
    // A battered masonry breakwater with rounded cutwaters. The
    // ledge, rubbing strips and iron rings sit above the high water line.
    void foot(float base){
        box({0,tide-.38f,0},{13.39f,5.998f,25.72f},.41f,flint,2);
        box({0,tide+2.13f,0},{12.91f,.619f,25.3f},.158f,concrete);
        box({0,tide+2.67f,0},{13.171f,.561f,25.94f},.17f,coping);
        for(float k:{-1.f,1.f}){
            V p={0,tide,k*12.237f};
            cylinder(p-Y*1.27f,4.332f,3.8f,flint,32,.19f);
            cylinder(p+Y*1.67f,4.511f,.62f,concrete,32,.11f);
            cylinder(p+Y*2.336f,4.184f,.56f,coping,32,.137f);
            for(int i=-2;i<=2;++i){
                Scope brace(g,Frame{p}.turn(Y,i*.513f+(k<0?pi:0)));
                box({0,.53f,4.29f},{.49f,2.71f,.46f},.06f,wire);
                for(int j=0;j<2;++j)
                    box({0,.26f+j,4.34f},{.687f,.185f,.561f},.041f,basalt);
            }
            box({0,base-2.07f,k*gauge},{9.6f,1.048f,8.925f},.112f,flint);
            for(float side:{-1.f,1.f})for(int j=0;j<2;j++){
                V l={side*4.32f,base-4.91f-.441f*j,k*gauge};
                box(l,{.372f,.196f,8.68f},0,j?concrete:coping);
            }
        }
    }
    void column(float base){
        // The paint wears to iron at the edges. Four projecting blades
        // on each return catch the first direct light.
        for(float v:{-1.f,1.f}){
            for(float d:{-1.f,1.f}){
                V p={d*1.741f,25.63f,v*1.996f};
                box(p,{.33f,40.15f,.544f},.06f,jade);
                box(p+v*.269f*Z,{.128f,40.2f,.136f},.018f,brassLeaf);
                box({d*2.711f,25.19f,v*.97f},{.557f,41.61f,.397f},.133f,jade);
                box({d*2.973f,25.19f,v*.971f},{.146f,41.63f,.139f},.046f,zinc);
                box({d*2.91f,44.96f,v*1.635f},{.378f,3.086f,.34f},.081f,bronze);
            }
            for(int i=-1;i<=1;++i){
                box({i*.691f,26.17f,v*1.85f},{.296f,39.89f,.373f},.035f,patina);
                box({v*2.537f,27.31f,i*.425f},{.39f,37.14f,.183f},.024f,patina);
            }
            box({v*2.643f,46.39f,0},{.497f,.328f,4.671f},.04f,bronze);
            for(int i=0;i<7;++i){
                float y=6.9f+i*5.851f;
                for(float d:{-1.f,1.f}){
                    box({d*2.53f,y,v*1.692f},{.947f,.654f,.94f},.052f,rail);
                    for(int j=0;j<2;++j)
                        g.oval({d*3.01f,y+(j-.5f)*.276f,v*1.69f},{.058f,.108f,.108f},wire,7,4);
                }
                box({0,y-.164f,v*2.173f},{2.763f,.207f,.134f},0,green);
            }
            for(int j=0;j<4;++j){
                V p={v*3.886f,base+1.98f,(j-1.5f)*1.106f};
                box(p,{.167f,3.92f,.548f},.024f,flint);
                box(p+v*.082f*X,{.13f,3.936f,.269f},.039f,concrete);
            }
        }
        box({0,base+4.11f,0},{8.239f,.383f,5.53f},.096f,coping);
        box({0,base+4.59f,0},{7.19f,.604f,4.856f},.14f,zinc);
        // Fluted cap and small Navigation Board light with a gallery.
        for(float sign:{-1.f,1.f}){
            for(int j=0;j<7;++j){
                float x=(j-3)*.719f;
                box({x,47.651f,sign*2.042f},{.279f,.977f,.221f},.031f,jade);
            }
            box({0,48.16f,sign*1.968f},{5.98f,.252f,.617f},.063f,bronze);
        }
        spin({0,49.023f,0},{{1.29f,0},{1.131f,.611f},{.712f,1.161f},{.517f,1.418f}},patina,12);
        cylinder({0,50.242f,0},.266f,2.266f,wire,10,.049f);
        cylinder({0,52.43f,0},.529f,.172f,brassLeaf,12,.036f);
        cylinder({0,52.576f,0},.28f,.539f,bronze,12,.053f);
    }
    void truss(float x,float a,float b){
        for(float s:{-1.f,1.f}){
            V start={x,a,s*5.88f},end={x,b,-s*5.88f};
            V along=unit(end-start);
            V across=cross(X,along);
            V up=x>0?X:-X;
            Scope member(g,Frame{mix(start,end,.5f),-across,along,X});
            float l=len(end-start);
            box({},{.707f,l,.376f},.047f,jade);
            for(float t:{-1.f,1.f})box({t*.382f,0,0},{.149f,l,.614f},.038f,green);
            for(int i=-3;i<=3;++i)box({0,i*l*.122f,up.x*.217f},{.698f,.213f,.057f},0,rail);
        }
        Scope panel(g,Frame{{x,(a+b)*.5f,0}}.turn(Y,x>0?pi*.5f:-pi*.5f).turn(X,pi*.5f));
        // The face of the sun emblem is raised from the crossing.
        cylinder({0,.147f,0},1.116f,.345f,wire,22,.083f);
        cylinder({0,.464f,0},.893f,.203f,bronze,22,.048f);
        band({0,.662f,0},.647f,.083f,brassLeaf,22,5);
        g.oval({0,.692f,0},{.376f,.115f,.376f},brassLeaf,15,8);
        for(int i=0;i<8;i++){
            Scope spokes(g,Frame{}.turn(Y,pi*.25f*i));
            box({0,.685f,.536f},{.078f,.152f,.267f},0,brassLeaf);
        }
    }
    void saddle(float station){
        // The split collar on each side of the cap follows the local
        // slope of the suspension cable. The maintenance gallery runs
        // below it, between the upper cross beam and the saddle.
        for(float sign:{-1.f,1.f}){
            float x=3.49f*sign;
            float y=hanger(station+x);
            V tangent=unit(V{1,hanger(station+x+.5f)-hanger(station+x-.5f),0});
            Scope approach(g,Frame{{x,y,0},tangent,cross(Z,tangent),Z});
            box({-.721f*sign,0,0},{1.906f,1.394f,1.992f},.181f,green);
            box({-.718f*sign,-.421f,0},{1.967f,.201f,2.471f},.081f,wire);
            for(float s:{-1.f,1.f}){
                box({-.663f*sign,.208f,s*.926f},{1.869f,1.042f,.234f},.123f,patina);
                for(int j=-1;j<=1;j++)g.oval({-.637f*sign+.612f*j,.18f,s*1.068f},vec(.106f),bronze,7,4);
            }
            for(int i=0;i<3;i++){
                float l=sign*(.19f+.463f*i);
                g.rod(X*l,X*(l+.182f*sign),.417f,zinc,10);
            }
        }
        box({0,42.958f,0},{7.21f,.211f,5.497f},.042f,deck);
        for(int i=0;i<4;i++){
            Scope side(g,Frame{}.turn(Y,pi*.5f*i));
            float w=i%2?5.376f:7.08f,z=i%2?3.54f:2.688f;
            for(float h:{43.506f,44.14f})
                g.rod({-w*.5f,h,z},{w*.5f,h,z},.044f,bronze,5);
            int n=i%2?4:6;
            for(int j=0;j<n;j++){
                V a={w*(float(j)/n-.5f),43.05f,z};
                g.rod(a,a+Y*1.128f,.052f,wire,5);
                if(j>0)g.rod(a+Y*.013f,a-Z*.914f-Y*1.193f,.082f,jade,5);
            }
            for(float s:{-1.f,1.f}){
                float x=s*w*.249f;
                box({x,45.877f,z-.457f},{.317f,2.21f,.36f},.04f,zinc);
                box({x,45.804f,z-.216f},{.187f,1.327f,.159f},.021f,brassLeaf);
            }
        }
    }
    void pylon(float s){
        Scope at(g,Frame{{s,0,0}});
        float base=road(s);
        foot(base);
        for(float k:{-1.f,1.f}){
            Scope side(g,Frame{{0,0,k*gauge}});
            box({0,(tide+base-.597f)*.5f,0},{8.87f,base-tide-.597f,8.63f},.32f,concrete,2);
            column(base);
            saddle(s);
            box({0,base-2.78f,0},{10.06f,1.186f,10.179f},0,coping);
            box({0,base+1.11f,0},{7.816f,6.04f,5.14f},0,concrete);
            box({0,24.59f,0},{5.19f,44.33f,3.74f},.224f,deck,2);
            for(float l:{-1.f,1.f})for(float r:{-1.f,1.f})
                box({l*2.43f,25.19f,r*1.69f},{.757f,43.17f,.668f},0,green);
            for(int i=0;i<7;++i){
                float y=6.9f+i*5.851f;
                box({0,y,0},{5.81f,.397f,4.257f},0,alloy);
                box({0,y-.253f,0},{5.89f,.241f,4.322f},0,wire);
            }
            box({0,46.66f,0},{6.61f,1.06f,5.08f},0,alloy);
            box({0,47.62f,0},{5.417f,.89f,3.976f},0,deck);
            box({0,48.54f,0},{4.123f,1.06f,3.341f},0,green);
            g.rod({0,48.54f,0},{0,53.618f,0},.122f,bronze,6);
            g.oval({0,53.71f,0},vec(.309f),lamp,8,5);
        }
        for(float y:{base-1.7f,15.237f,30.76f,43.787f}){
            box({0,y,0},{4.43f,1.16f,14.44f},0,deck);
            box({0,y+.451f,0},{4.77f,.291f,14.58f},0,alloy);
        }
        for(float x:{-1.861f,1.861f}){
            truss(x,15.64f,30.51f);
            truss(x,31.18f,43.48f);
            g.tube(21,9,[&](float u){
                float t=(u-.5f)*pi;
                return four(V{x,10.09f+4.81f*cosf(t),5.96f*sinf(t)},.49f);
            },deck,X);
            for(int i=-2;i<=2;i++){
                float z=i*1.54f,y=10.09f+4.81f*root(1-sq(z/5.96f));
                box({x,(y+15.1f)*.5f,z},{.423f,std::max(.19f,15.1f-y),.428f},.054f,jade);
            }
            for(float a:{15.24f,30.765f,43.785f}){
                box({x*1.214f,a-.471f,0},{.407f,.287f,12.32f},.068f,patina);
                for(int i=-4;i<=4;i++)
                    box({x*1.198f,a,i*1.196f},{.336f,.777f,.496f},.029f,jade);
            }
        }
    }
    // The bridge lands under two short, covered approaches. The
    // incline vanishes at both ends so that the axles meet level road.
    void approach(float side){
        Scope at(g,Frame{{side*(abutment+5),quay,0}}.turn(Y,side>0?0:pi));
        box({6,-.21f,0},{24,.42f,16.4f},0,paving);
        for(float s:{-1.f,1.f}){
            box({6,2.617f,s*6.62f},{22,5.31f,1.19f},0,flint);
            box({-4.87f,2.636f,s*6.629f},{1.332f,5.311f,1.474f},0,concrete);
            for(int i=0;i<4;++i)box({.693f+i*3.43f,3.42f,s*7.194f},{2.29f,2.071f,.141f},0,wire);
            box({-5.61f,3.97f,s*6.627f},{.117f,.582f,.329f},0,lamp);
        }
        box({6,5.316f,0},{22,.89f,15.411f},0,patina);
        box({6,5.761f,0},{22,.14f,15.611f},0,zinc);
        box({16,2.5f,0},{1,5.03f,13.47f},0,dark);
        box({-5.19f,5.119f,0},{.85f,1.273f,15.54f},0,concrete);
        // A dark lining keeps the end of the covered carriageway
        // in shadow, even when the light is low over the opposite bank.
        box({6,4.783f,0},{21.261f,.173f,12.87f},0,wire);
        for(float s:{-1.f,1.f})box({-5.4f,4.101f,s*5.781f},{.83f,1.072f,1.037f},0,flint);
    }
    void bridge(){
        size_t first=g.v.size();
        Scope site(g,axis());
        for(float t:{-1.f,1.f}){
            pylon(t*station);
            approach(t);
            for(float h:{134.f,165.f,193.f,220.f,247.f}){
                float s=h*t,y=road(s);
                box({s,(y+tide-3.51f)*.5f,0},{5.97f,y-tide+2.21f,13.956f},0,concrete);
                box({s,y-1.77f,0},{7.24f,1.54f,15.081f},0,basalt);
                box({s,tide+.25f,0},{8.89f,2.76f,18.186f},0,concrete);
            }
        }
        // Swept cambered deck, box girder, railings and lamp standards.
        for(int side=0;side<4;++side)g.patch(spans,1,[&](float a,float b){
            float s=stationAt(a);
            P p[]={{-7.72f,-1.935f},{-7.72f,0},{7.72f,0},{7.72f,-1.935f}};
            auto uv=mix(p[side],p[(side+1)%4],b);
            V n[]={-Z,Y,Z,-Y};
            return Vertex(V{s,road(s)+uv.y,uv.x},side==1?Paint(0x443d48,JERSEY):deck,Q{s,uv.x,0,0},n[side]);
        });
        for(int j=0;j<=104;++j){
            float a=-260.f+5.f*j;
            box({a,road(a)-1.14f,0},{.374f,1.981f,16.034f},0,green);
            box({a,road(a)-2.11f,0},{.597f,.187f,16.181f},0,rail);
        }
        for(float t:{-1.f,1.f}){
            for(float h:{-1.81f,-.39f,.29f,1.12f}){
                g.tube(96,6,[&](float a){
                    float s=stationAt(a);
                    return four(V{s,road(s)+h,7.73f*t},h<0?.193f:.092f);
                },h<0?deck:alloy);
            }
            for(int i=0;i<152;i++){
                float a=mix(-abutment,abutment,(i+.5f)/152);
                box({a,road(a)+.38f,7.697f*t},{.209f,1.61f,.253f},0,wire);
                if(i%6==1){
                    float y=road(a);
                    g.rod({a,y+.7f,t*6.22f},{a,y+5.84f,t*6.22f},.088f,deck,5);
                    g.rod({a,y+5.84f,t*6.22f},{a,y+6.17f,t*5.01f},.077f,deck,5);
                    g.oval({a,y+6.17f,t*5.01f},V{.19f,.143f,.514f},lamp,8,4);
                }
                if(i==151)break;
                float b=mix(-abutment,abutment,(i+1.5f)/152);
                g.rod({a,road(a)-.51f,t*7.74f},{b,road(b)-1.713f,t*7.74f},.091f,alloy,5);
                g.rod({a,road(a)-1.713f,t*7.74f},{b,road(b)-.51f,t*7.74f},.091f,alloy,5);
            }
            float anchor[]={-abutment,-station,station,abutment};
            for(int i=0;i<3;++i){
                float a=anchor[i],b=anchor[i+1];
                g.tube(58,8,[&](float k){
                    float s=mix(a,b,k);
                    return four(V{s,hanger(s),t*gauge},.313f);
                },wire);
                int n=i==1?46:23;
                for(int j=1;j<n;j++){
                    float s=mix(a,b,float(j)/n);
                    g.rod({s,road(s),t*gauge},{s,hanger(s),t*gauge},.094f,green,6);
                    box({s,hanger(s),t*gauge},{.516f,.92f,.881f},.092f,rail);
                    if(j%2==1){
                        g.rod({s,hanger(s),t*gauge},{s,hanger(s)+.714f,t*gauge},.077f,bronze,6);
                        g.oval({s,hanger(s)+.729f,t*gauge},vec(.132f),lamp,7,4);
                    }
                }
            }
        }
        for(size_t i=first;i<g.v.size();i++)g.v[i].c.w=-19;
    }
};
} // namespace jf::curtain
